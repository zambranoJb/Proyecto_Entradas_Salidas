const express = require('express');
const db = require('./db');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const puppeteer = require('puppeteer');
const jwt = require('jsonwebtoken');
const config = require('./config');
const { verificarCredenciales, registrarTransaccion, verificarAlertasStock } = require('./usuarios');
const { autenticar, autorizar, soloRoles } = require('./middleware');

const app = express();
const port = Number(process.env.PORT || (config.server && config.server.port) || 3000);

// CORS según config
const corsOptions = (config.server && config.server.cors) ? config.server.cors : { origin: '*', credentials: true };
app.use(cors(corsOptions));
app.use(express.json());

// Logging simple de todas las peticiones (método y URL)
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - start;
    console.log(`[REQ] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${ms}ms)`);
  });
  next();
});

// Servir archivos estáticos (public si existe) y, como fallback, el directorio actual
const publicDir = path.join(__dirname, 'public');
app.use(express.static(publicDir));
app.use(express.static(__dirname));

// Ruta raíz: entregar index.html si existe
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Endpoint: emitir token de override para movimientos (solo admin/supervisor mediante credenciales)
app.post('/api/auth/override-movimiento', async (req, res) => {
  try {
    console.log('[OVERRIDE] Intento de autorización recibido');
    const { username, password } = req.body || {};
    if (!username || !password) {
      return res.status(400).json({ mensaje: 'username y password requeridos' });
    }
    const resultado = await verificarCredenciales(username, password);
    if (!resultado?.valido || !resultado?.usuario) {
      return res.status(401).json({ mensaje: 'Credenciales inválidas' });
    }
    const rol = resultado.usuario.rol;
    if (!['admin','supervisor'].includes(rol)) {
      return res.status(403).json({ mensaje: 'Solo admin/supervisor pueden autorizar movimientos' });
    }
    // Token corto con scope específico
    const payload = {
      scope: 'mov_override',
      emisor_id: resultado.usuario.id,
      emisor: resultado.usuario.username,
      rol_emisor: rol
    };
    const secret = (config.jwt && config.jwt.secret) || 'secret';
    const token = jwt.sign(payload, secret, { expiresIn: '5m' });
    return res.json({ mensaje: 'Autorización generada', override_token: token, expira: '5m' });
  } catch (e) {
    console.error('Error en /api/auth/override-movimiento:', e);
    return res.status(500).json({ mensaje: 'Error en el servidor' });
  }
});

// Guardar PDF del dashboard usando Puppeteer
app.post('/api/dashboard/guardar-pdf', autenticar, async (req, res) => {
    let browser;
    try {
        const { html, nombre } = req.body || {};
        if (!html || typeof html !== 'string') {
            return res.status(400).json({ mensaje: 'HTML requerido' });
        }
        const fecha = new Date();
        const y = fecha.getFullYear();
        const m = String(fecha.getMonth()+1).padStart(2,'0');
        const ym = `${y}-${m}`;
        const base = path.join(__dirname, 'comprobantes', 'dashboard', ym);
        await fs.promises.mkdir(base, { recursive: true });
        const safeName = String(nombre || 'dashboard').replace(/[^A-Za-z0-9_-]/g, '-');
        const ts = `${y}${m}${String(fecha.getDate()).padStart(2,'0')}_${String(fecha.getHours()).padStart(2,'0')}${String(fecha.getMinutes()).padStart(2,'0')}`;
        const filename = `${safeName}_${ts}.pdf`;
        const filePath = path.join(base, filename);

        const executablePath = resolveLocalBrowserPath();
        browser = await puppeteer.launch({
            headless: 'new',
            executablePath,
            args: ['--no-sandbox', '--disable-setuid-sandbox', '--allow-file-access-from-files']
        });
        const page = await browser.newPage();
        // Incrustar imágenes locales como data URI para eliminar problemas de rutas
        const htmlInlined = await inlineImagesToDataUris(html);
        const baseHref = 'file://' + __dirname.replace(/\\/g, '/') + '/';
        const htmlWithBase = injectBaseHref(htmlInlined, baseHref);
        await page.setContent(htmlWithBase, { waitUntil: 'networkidle0' });
        await page.emulateMediaType('screen');
        await page.pdf({
            path: filePath,
            format: 'A4',
            printBackground: true,
            margin: { top: '12mm', right: '12mm', bottom: '12mm', left: '12mm' }
        });

        // Exponer URL pública servible por Express (ya sirve __dirname como estático)
        const relPath = path.relative(__dirname, filePath).replace(/\\/g, '/');
        const publicUrl = `/${relPath}`;
        res.json({ mensaje: 'PDF del dashboard guardado', ruta: filePath, publicUrl });
    } catch (err) {
        console.error('Error generando PDF del dashboard:', err);
        res.status(500).json({ mensaje: 'Error al generar PDF del dashboard' });
    } finally {
        try { await browser?.close(); } catch (_) {}
    }
});

// Favicon: servir logo si el navegador solicita /favicon.ico
app.get('/favicon.ico', (req, res) => {
  const iconPath = path.join(__dirname, 'imagenes', 'LOBO.png');
  try {
    if (fs.existsSync(iconPath)) {
      res.type('image/png');
      return res.sendFile(iconPath);
    }
  } catch (_) {}
  // Si no existe, responde 204 para evitar error en consola
  res.status(204).end();
});

// Resolver ruta de Chrome/Edge local en Windows para evitar descarga de Chromium
function resolveLocalBrowserPath() {
  const envPath = process.env.PUPPETEER_EXECUTABLE_PATH;
  if (envPath && fs.existsSync(envPath)) return envPath;
  const candidates = [
    'C\\\\Program Files\\\\Google\\\\Chrome\\\\Application\\\\chrome.exe',
    'C\\\\Program Files (x86)\\\\Google\\\\Chrome\\\\Application\\\\chrome.exe',
    'C\\\\Program Files\\\\Microsoft\\\\Edge\\\\Application\\\\msedge.exe',
    'C\\\\Program Files (x86)\\\\Microsoft\\\\Edge\\\\Application\\\\msedge.exe'
  ];
  for (const p of candidates) { 
    if (fs.existsSync(p)) return p; 
  }
  return undefined; // Puppeteer usará su Chromium si está disponible
}

// Inyectar <base href> para que recursos relativos (imagenes/, css) se resuelvan al directorio del proyecto
function injectBaseHref(html, baseHref) {
  try {
    if (!html || typeof html !== 'string') return html;
    if (/<!doctype/i.test(html) === false && /<html/i.test(html) === false) {
      // Si es solo un fragmento, envolver mínimamente
      html = `<!DOCTYPE html><html><head></head><body>${html}</body></html>`;
    }
    if (/<head[^>]*>/i.test(html)) {
      return html.replace(/<head([^>]*)>/i, `<head$1><base href="${baseHref}">`);
    }
    // Si no hay <head>, inserta uno al inicio de <html>
    return html.replace(/<html([^>]*)>/i, `<html$1><head><base href="${baseHref}"></head>`);
  } catch (_) {
    return html;
  }
}

// Convertir <img src="imagenes/..."> a Data URI (Base64) para garantizar carga en PDF
async function inlineImagesToDataUris(html) {
  try {
    if (!html || typeof html !== 'string') return html;
    // Aceptar rutas con o sin slash inicial: '/imagenes/...' o 'imagenes/...'
    const regex = /(<img\s+[^>]*src=["'])(\/?imagenes\/[^"'>]+)(["'][^>]*>)/ig;
    const matches = [...html.matchAll(regex)];
    if (matches.length === 0) return html;

    let result = html;
    for (const m of matches) {
      const fullMatch = m[0];
      const prefix = m[1];
      const relPath = m[2];
      const suffix = m[3];
      // Normalizar removiendo el slash inicial si existe
      const relNoSlash = relPath.replace(/^\//, '');
      const absPath = path.join(__dirname, relNoSlash);
      try {
        const ext = path.extname(absPath).toLowerCase();
        const mime =
          ext === '.png' ? 'image/png' :
          ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' :
          ext === '.webp' ? 'image/webp' :
          ext === '.gif' ? 'image/gif' :
          ext === '.svg' ? 'image/svg+xml' : null;
        if (!mime) continue;
        const buf = await fs.promises.readFile(absPath);
        const base64 = buf.toString('base64');
        const dataUri = `data:${mime};base64,${base64}`;
        const replaced = `${prefix}${dataUri}${suffix}`;
        // Reemplazar solo esta ocurrencia específica para mantener posiciones del resto de matches
        result = result.replace(fullMatch, replaced);
      } catch (_) {
        // Si falla lectura, lo dejamos como estaba y seguimos
      }
    }
    return result;
  } catch (_) {
    return html;
  }
}

// Guardar comprobante como PDF usando Puppeteer
app.post('/api/comprobantes/guardar-pdf', autenticar, async (req, res) => {
    let browser;
    try {
        const { html, tipo, fechaIso, folio } = req.body || {};
        if (!html || typeof html !== 'string') {
            return res.status(400).json({ mensaje: 'HTML requerido' });
        }
        const tipoDir = (tipo === 'salida' || tipo === 'entrada') ? (tipo + 's') : 'movimientos';
        const fecha = new Date(fechaIso || Date.now());
        const y = fecha.getFullYear();
        const m = String(fecha.getMonth()+1).padStart(2,'0');
        const ym = `${y}-${m}`;
        const base = path.join(__dirname, 'comprobantes', tipoDir, ym);
        await fs.promises.mkdir(base, { recursive: true });
        const safe = String(folio || 'SIN-FOLIO').replace(/[^A-Za-z0-9_-]/g, '-');
        const ts = `${y}${m}${String(fecha.getDate()).padStart(2,'0')}_${String(fecha.getHours()).padStart(2,'0')}${String(fecha.getMinutes()).padStart(2,'0')}`;
        const filename = `${safe}_${ts}.pdf`;
        const filePath = path.join(base, filename);

        const executablePath = resolveLocalBrowserPath();
        browser = await puppeteer.launch({
            headless: 'new',
            executablePath,
            args: ['--no-sandbox', '--disable-setuid-sandbox', '--allow-file-access-from-files']
        });
        const page = await browser.newPage();
        // Incrustar imágenes locales como data URI para eliminar problemas de rutas
        const htmlInlined = await inlineImagesToDataUris(html);
        const baseHref = 'file://' + __dirname.replace(/\\/g, '/') + '/';
        const htmlWithBase = injectBaseHref(htmlInlined, baseHref);
        await page.setContent(htmlWithBase, { waitUntil: 'networkidle0' });
        await page.emulateMediaType('screen');
        await page.pdf({
            path: filePath,
            format: 'A4',
            printBackground: true,
            margin: { top: '12mm', right: '12mm', bottom: '12mm', left: '12mm' }
        });

        // Exponer URL pública servible por Express (ya sirve __dirname como estático)
        const relPath = path.relative(__dirname, filePath).replace(/\\/g, '/');
        const publicUrl = `/${relPath}`;
        res.json({ mensaje: 'PDF guardado', ruta: filePath, publicUrl });
    } catch (err) {
        console.error('Error generando PDF del comprobante:', err);
        res.status(500).json({ mensaje: 'Error al generar PDF' });
    } finally {
        try { await browser?.close(); } catch (_) {}
    }
});

// Guardar comprobante (HTML) en carpeta por tipo y mes
app.post('/api/comprobantes/guardar', autenticar, async (req, res) => {
    try {
        const { html, tipo, fechaIso, folio } = req.body || {};
        if (!html || typeof html !== 'string') {
            return res.status(400).json({ mensaje: 'HTML requerido' });
        }
        const tipoDir = (tipo === 'salida' || tipo === 'entrada') ? (tipo + 's') : 'movimientos';
        const fecha = new Date(fechaIso || Date.now());
        const y = fecha.getFullYear();
        const m = String(fecha.getMonth()+1).padStart(2,'0');
        const ym = `${y}-${m}`;
        const base = path.join(__dirname, 'comprobantes', tipoDir, ym);
        await fs.promises.mkdir(base, { recursive: true });
        const safe = String(folio || 'SIN-FOLIO').replace(/[^A-Za-z0-9_-]/g, '-');
        const ts = `${y}${m}${String(fecha.getDate()).padStart(2,'0')}_${String(fecha.getHours()).padStart(2,'0')}${String(fecha.getMinutes()).padStart(2,'0')}`;
        const filename = `${safe}_${ts}.html`;
        const filePath = path.join(base, filename);
        await fs.promises.writeFile(filePath, html, 'utf8');
        // Exponer URL pública servible por Express
        const relPath = path.relative(__dirname, filePath).replace(/\\/g, '/');
        const publicUrl = `/${relPath}`;
        res.json({ mensaje: 'Comprobante guardado', ruta: filePath, publicUrl });
    } catch (err) {
        console.error('Error guardando comprobante:', err);
        res.status(500).json({ mensaje: 'Error al guardar comprobante' });
    }
});

// Función auxiliar para obtener el nombre de la tabla
function getTableName(tipo) {
    if (tipo === 'venta') return 'inventory.inventario_venta';
    if (tipo === 'renta') return 'inventory.inventario_renta';
    return null;
}

// Registrar movimiento con múltiples items: actualiza stock y registra cabecera/detalles
app.post('/api/movimientos/registrar', autenticar, async (req, res) => {
  const { folio, tipo_inventario, tipo_movimiento, origen, destino, cliente_proyecto, observaciones, items } = req.body || {};
  try {
    const tableName = getTableName(tipo_inventario);
    const usuarioId = req.usuario?.id;
    const rol = req.usuario?.rol;
    // Reglas de acceso: admin/supervisor sin verificación extra; operario requiere override token válido
    if (!['admin', 'supervisor'].includes(rol)) {
      const overrideToken = req.headers['x-override-token'] || req.body?.override_token || '';
      if (!overrideToken) {
        return res.status(403).json({ mensaje: 'Operación requiere autorización de supervisor/admin' });
      }
      try {
        const decoded = jwt.verify(overrideToken, (config.jwt && config.jwt.secret) || '');
        if (decoded?.scope !== 'mov_override') {
          return res.status(403).json({ mensaje: 'Token de autorización inválido (scope)' });
        }
        // opcional: validar que el emisor sea admin/supervisor (cargado en payload)
        if (!['admin','supervisor'].includes(decoded?.rol_emisor)) {
          return res.status(403).json({ mensaje: 'Token de autorización inválido (rol emisor)' });
        }
      } catch (e) {
        return res.status(401).json({ mensaje: 'Token de autorización inválido o expirado' });
      }
    }
    if (!tableName) return res.status(400).json({ mensaje: 'tipo_inventario inválido (venta|renta)' });
    if (!['entrada','salida'].includes(tipo_movimiento)) return res.status(400).json({ mensaje: 'tipo_movimiento inválido (entrada|salida)' });
    if (!Array.isArray(items) || items.length === 0) return res.status(400).json({ mensaje: 'items vacío' });

    // Validar items
    for (const it of items) {
      const qty = Math.trunc(Number(it?.cantidad));
      if (!it?.codigo_barras || !Number.isFinite(qty) || qty <= 0) {
        return res.status(400).json({ mensaje: 'Cada item requiere codigo_barras y cantidad > 0' });
      }
    }

    const client = await db.connect();
    try {
      await client.query('BEGIN');
      const insMov = await client.query(
        `INSERT INTO inventory.movimientos (folio, tipo_inventario, tipo_movimiento, usuario_id, origen, destino, cliente_proyecto, observaciones)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id, fecha`,
        [folio || null, tipo_inventario, tipo_movimiento, usuarioId || null, origen || null, destino || null, cliente_proyecto || null, observaciones || null]
      );
      const movimientoId = insMov.rows[0].id;
      const resultados = [];

      for (const it of items) {
        const codigo = it.codigo_barras;
        const qty = Math.trunc(Number(it.cantidad));
        // Bloquear fila para consistencia
        const r0 = await client.query(`SELECT stock FROM ${tableName} WHERE codigo_barras = $1 FOR UPDATE`, [codigo]);
        if (r0.rows.length === 0) {
          throw new Error(`Producto no encontrado: ${codigo}`);
        }
        const stockAnterior = Number(r0.rows[0].stock) || 0;
        let upd;
        if (tipo_movimiento === 'salida') {
          if (stockAnterior < qty) {
            throw new Error(`Stock insuficiente para ${codigo}. Disponible: ${stockAnterior}, solicitado: ${qty}`);
          }
          upd = await client.query(`UPDATE ${tableName} SET stock = GREATEST(COALESCE(stock,0) - $1, 0) WHERE codigo_barras = $2 RETURNING stock`, [qty, codigo]);
        } else {
          upd = await client.query(`UPDATE ${tableName} SET stock = COALESCE(stock,0) + $1 WHERE codigo_barras = $2 RETURNING stock`, [qty, codigo]);
        }
        const nuevoStock = Number(upd.rows[0].stock) || 0;
        await client.query(
          `INSERT INTO inventory.movimiento_detalles (movimiento_id, codigo_barras, cantidad, stock_anterior, stock_nuevo)
           VALUES ($1,$2,$3,$4,$5)`,
          [movimientoId, codigo, qty, stockAnterior, nuevoStock]
        );
        resultados.push({ codigo_barras: codigo, cantidad: qty, stockAnterior, stockNuevo: nuevoStock });
      }

      await client.query('COMMIT');
      client.release();

      // Best-effort fuera de la transacción
      try {
        for (const r of resultados) {
          await registrarTransaccion(usuarioId, r.codigo_barras, tipo_inventario, tipo_movimiento, r.stockAnterior, r.stockNuevo, observaciones);
          await verificarAlertasStock(r.codigo_barras, tipo_inventario, r.stockNuevo);
        }
      } catch (_) {}

      return res.json({ mensaje: 'Movimiento registrado', movimientoId, tipo_inventario, tipo_movimiento, items: resultados });
    } catch (err) {
      try { await client.query('ROLLBACK'); } catch (_) {}
      client.release();
      return res.status(400).json({ mensaje: err.message || 'Error en movimiento' });
    }
  } catch (error) {
    console.error('Error en /api/movimientos/registrar:', error);
    return res.status(500).json({ mensaje: 'Error en el servidor' });
  }
});

// Ruta de login
app.post('/api/auth/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        
        if (!username || !password) {
            return res.status(400).json({ 
                error: 'Usuario y contraseña son requeridos' 
            });
        }
        
        const resultado = await verificarCredenciales(username, password);
        
        if (resultado.valido) {
            res.json({
                mensaje: 'Login exitoso',
                usuario: resultado.usuario,
                token: resultado.token
            });
        } else {
            res.status(401).json({ 
                error: resultado.mensaje 
            });
        }
    } catch (error) {
        console.error('Error en login:', error);
        res.status(500).json({ 
            error: 'Error interno del servidor' 
        });
    }
});

// Ruta para obtener información de un producto (requiere autenticación)
app.get('/api/inventario/:tipo/:codigoBarras', autenticar, async (req, res) => {
    const { tipo, codigoBarras } = req.params;
    const tableName = getTableName(tipo);
    if (!tableName) {
        return res.status(400).json({ mensaje: 'Tipo de inventario inválido' });
    }
    try {
        const query = 'SELECT * FROM ' + tableName + ' WHERE codigo_barras = $1';
        const result = await db.query(query, [codigoBarras]);
        
        if (result.rows.length > 0) {
            res.json(result.rows[0]);
        } else {
            res.status(404).json({ mensaje: 'Producto no encontrado' });
        }
    } catch (error) {
        console.error('Error al obtener el producto:', error);
        res.status(500).json({ mensaje: 'Error en el servidor' });
    }
});

// Ruta para actualizar el stock (requiere autenticación)
app.post('/api/actualizar-stock', autenticar, async (req, res) => {
    const { tipo, codigoBarras, cantidad, operacion, observaciones } = req.body;
    const tableName = getTableName(tipo);
    const usuarioId = req.usuario.id;

    // Validar la entrada
    if (!tableName) {
        return res.status(400).json({ mensaje: 'Tipo de inventario inválido' });
    }
    const qty = Math.trunc(Number(cantidad));
    if (!Number.isFinite(qty) || qty <= 0) {
        return res.status(400).json({ mensaje: 'Cantidad no válida' });
    }
    if (operacion !== 'entrada' && operacion !== 'salida') {
        return res.status(400).json({ mensaje: 'Operación no válida' });
    }

    try {
        // Obtener stock actual
        const stockActual = await db.query(
            'SELECT stock FROM ' + tableName + ' WHERE codigo_barras = $1',
            [codigoBarras]
        );

        if (stockActual.rows.length === 0) {
            return res.status(404).json({ mensaje: 'Producto no encontrado' });
        }

        const stockAnterior = Number(stockActual.rows[0].stock) || 0;
        let query;
        let nuevoStock;

        if (operacion === 'salida') {
            // Verificar stock suficiente
            if (stockAnterior < qty) {
                return res.status(400).json({ 
                    mensaje: `Stock insuficiente. Disponible: ${stockAnterior}, Solicitado: ${qty}` 
                });
            }
            
            // Evitar negativos y tratar NULL como 0
            query = 'UPDATE ' + tableName + ' SET stock = GREATEST(COALESCE(stock,0) - $1, 0) WHERE codigo_barras = $2 RETURNING *';
            nuevoStock = Math.max(stockAnterior - qty, 0);
        } else if (operacion === 'entrada') {
            query = 'UPDATE ' + tableName + ' SET stock = COALESCE(stock,0) + $1 WHERE codigo_barras = $2 RETURNING *';
            nuevoStock = stockAnterior + qty;
        } else {
            return res.status(400).json({ mensaje: 'Operación no válida' });
        }

        const result = await db.query(query, [qty, codigoBarras]);
        
        if (result.rows.length > 0) {
            // Tomar stock actualizado desde la BD como fuente de verdad
            const updatedRow = result.rows[0];
            const nuevoStockFromDb = Number(updatedRow.stock);

            // Registrar transacción en historial
            await registrarTransaccion(
                usuarioId, 
                codigoBarras, 
                tipo, 
                operacion, 
                stockAnterior, 
                Number.isFinite(nuevoStockFromDb) ? nuevoStockFromDb : nuevoStock, 
                observaciones
            );

            // Verificar alertas de stock
            await verificarAlertasStock(codigoBarras, tipo, Number.isFinite(nuevoStockFromDb) ? nuevoStockFromDb : nuevoStock);

            res.json({ 
                mensaje: `Operación exitosa. Nuevo stock: ${Number.isFinite(nuevoStockFromDb) ? nuevoStockFromDb : nuevoStock}`,
                nuevoStock: Number.isFinite(nuevoStockFromDb) ? nuevoStockFromDb : Number(nuevoStock),
                stockAnterior: Number(stockAnterior),
                cantidadCambiada: qty,
                codigoBarras,
                tipo
            });
        } else {
            res.status(404).json({ mensaje: 'Producto no encontrado' });
        }
    } catch (error) {
        console.error('Error al actualizar stock:', error);
        res.status(500).json({ mensaje: 'Error en el servidor' });
    }
});

// Ruta para obtener todos los productos (requiere autenticación)
app.get('/api/inventario/all', autenticar, async (req, res) => {
    try {
        const ventaResult = await db.query('SELECT * FROM inventory.inventario_venta');
        const rentaResult = await db.query('SELECT * FROM inventory.inventario_renta');

        // Combinar resultados y agregar un campo 'tipo'
        const ventaProducts = ventaResult.rows.map(product => ({ ...product, tipo: 'venta' }));
        const rentaProducts = rentaResult.rows.map(product => ({ ...product, tipo: 'renta' }));
        const allProducts = [...ventaProducts, ...rentaProducts];

        res.json(allProducts);
    } catch (err) {
        console.error(err);
        res.status(500).json({ mensaje: 'Error en el servidor' });
    }
});

// Ruta para obtener historial de transacciones (solo admin y supervisor)
app.get('/api/historial', autenticar, soloRoles(['admin', 'supervisor']), async (req, res) => {
    try {
        const { fecha_inicio, fecha_fin, usuario_id, codigo_barras, operacion } = req.query;
        
        let query = `
            SELECT ht.*, u.nombre_completo as nombre_usuario, u.username
            FROM inventory.historial_transacciones ht
            JOIN inventory.usuarios u ON ht.usuario_id = u.id
            WHERE 1=1
        `;
        
        const params = [];
        let paramIndex = 1;
        
        if (fecha_inicio) {
            query += ` AND ht.fecha_transaccion >= $${paramIndex}`;
            params.push(fecha_inicio);
            paramIndex++;
        }
        
        if (fecha_fin) {
            query += ` AND ht.fecha_transaccion <= $${paramIndex}`;
            params.push(fecha_fin);
            paramIndex++;
        }
        
        if (usuario_id) {
            query += ` AND ht.usuario_id = $${paramIndex}`;
            params.push(usuario_id);
            paramIndex++;
        }
        
        if (codigo_barras) {
            query += ` AND ht.codigo_barras = $${paramIndex}`;
            params.push(codigo_barras);
            paramIndex++;
        }
        
        if (operacion) {
            query += ` AND ht.operacion = $${paramIndex}`;
            params.push(operacion);
            paramIndex++;
        }
        
        query += ` ORDER BY ht.fecha_transaccion DESC LIMIT 100`;
        
        const result = await db.query(query, params);
        res.json(result.rows);
    } catch (error) {
        console.error('Error al obtener historial:', error);
        res.status(500).json({ mensaje: 'Error en el servidor' });
    }
});

// Ruta para obtener alertas de stock (solo admin y supervisor)
app.get('/api/alertas-stock', autenticar, soloRoles(['admin', 'supervisor']), async (req, res) => {
    try {
        const query = `
            SELECT * FROM inventory.alertas_stock 
            WHERE estado = 'activa' 
            ORDER BY fecha_alerta DESC
        `;
        
        const result = await db.query(query);
        res.json(result.rows);
    } catch (error) {
        console.error('Error al obtener alertas:', error);
        res.status(500).json({ mensaje: 'Error en el servidor' });
    }
});

// Ruta para resolver alerta de stock (solo admin y supervisor)
app.put('/api/alertas-stock/:id/resolver', autenticar, soloRoles(['admin', 'supervisor']), async (req, res) => {
    try {
        const { id } = req.params;
        const { estado, observaciones } = req.body;
        
        const query = `
            UPDATE inventory.alertas_stock 
            SET estado = $1, fecha_resolucion = CURRENT_TIMESTAMP 
            WHERE id = $2 
            RETURNING *
        `;
        
        const result = await db.query(query, [estado, id]);
        
        if (result.rows.length > 0) {
            res.json({ 
                mensaje: 'Alerta resuelta', 
                alerta: result.rows[0] 
            });
        } else {
            res.status(404).json({ mensaje: 'Alerta no encontrada' });
        }
    } catch (error) {
        console.error('Error al resolver alerta:', error);
        res.status(500).json({ mensaje: 'Error en el servidor' });
    }
});

// ============================
//  Administración (solo admin)
// ============================

// Asegurar tabla de roles mínimo viable
async function ensureRolesTable() {
  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS inventory.roles (
        id SERIAL PRIMARY KEY,
        nombre TEXT UNIQUE NOT NULL,
        descripcion TEXT
      );
    `);
  } catch (_) { /* noop */ }
}

// ----- Usuarios -----
app.get('/api/admin/usuarios', autenticar, soloRoles(['admin']), async (req, res) => {
  try {
    const r = await db.query(`SELECT id, username, nombre_completo, rol, activo FROM inventory.usuarios ORDER BY id ASC`);
    res.json(r.rows);
  } catch (e) {
    console.error('GET /api/admin/usuarios', e);
    res.status(500).json({ mensaje: 'Error al obtener usuarios' });
  }
});

app.post('/api/admin/usuarios', autenticar, soloRoles(['admin']), async (req, res) => {
  try {
    const { username, nombre_completo, rol, password } = req.body || {};
    if (!username || !password) return res.status(400).json({ mensaje: 'username y password requeridos' });
    if (!nombre_completo) return res.status(400).json({ mensaje: 'nombre_completo es requerido' });
    // Validar rol contra los permitidos por el esquema (admin, operario, supervisor)
    const allowedRoles = new Set(['admin', 'operario', 'supervisor']);
    const rolFinal = (rol && allowedRoles.has(rol)) ? rol : (rol ? null : 'operario');
    if (rol && !allowedRoles.has(rol)) {
      return res.status(400).json({ mensaje: 'Rol inválido. Use admin, operario o supervisor' });
    }
    const r = await db.query(
      `INSERT INTO inventory.usuarios (username, nombre_completo, rol, password, activo)
       VALUES ($1,$2,$3,$4,true) RETURNING id, username, nombre_completo, rol, activo`,
      [username, nombre_completo || null, rolFinal, password]
    );
    res.json(r.rows[0]);
  } catch (e) {
    console.error('POST /api/admin/usuarios', e);
    // 23505: unique_violation, 23514: check_violation
    if (e && e.code === '23505') {
      return res.status(409).json({ mensaje: 'El username ya existe' });
    }
    if (e && e.code === '23514') {
      return res.status(400).json({ mensaje: 'Datos inválidos para crear usuario (violación de restricción)' });
    }
    if (e && e.code === '23502') { // not_null_violation
      return res.status(400).json({ mensaje: 'Faltan campos obligatorios (verifique nombre_completo, username, password, rol)' });
    }
    res.status(500).json({ mensaje: 'Error al crear usuario' });
  }
});

app.put('/api/admin/usuarios/:id', autenticar, soloRoles(['admin']), async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre_completo, rol, activo } = req.body || {};
    const r = await db.query(
      `UPDATE inventory.usuarios SET
         nombre_completo = COALESCE($1, nombre_completo),
         rol = COALESCE($2, rol),
         activo = COALESCE($3, activo)
       WHERE id = $4
       RETURNING id, username, nombre_completo, rol, activo`,
      [nombre_completo ?? null, rol ?? null, typeof activo === 'boolean' ? activo : null, id]
    );
    if (r.rows.length === 0) return res.status(404).json({ mensaje: 'Usuario no encontrado' });
    res.json(r.rows[0]);
  } catch (e) {
    console.error('PUT /api/admin/usuarios/:id', e);
    res.status(500).json({ mensaje: 'Error al actualizar usuario' });
  }
});

app.put('/api/admin/usuarios/:id/password', autenticar, soloRoles(['admin']), async (req, res) => {
  try {
    const { id } = req.params;
    const { password } = req.body || {};
    if (!password) return res.status(400).json({ mensaje: 'password requerido' });
    const r = await db.query(
      `UPDATE inventory.usuarios SET password = $1 WHERE id = $2 RETURNING id`,
      [password, id]
    );
    if (r.rows.length === 0) return res.status(404).json({ mensaje: 'Usuario no encontrado' });
    res.json({ mensaje: 'Password actualizado' });
  } catch (e) {
    console.error('PUT /api/admin/usuarios/:id/password', e);
    res.status(500).json({ mensaje: 'Error al actualizar contraseña' });
  }
});

app.delete('/api/admin/usuarios/:id', autenticar, soloRoles(['admin']), async (req, res) => {
  try {
    const { id } = req.params;
    const r = await db.query(`DELETE FROM inventory.usuarios WHERE id = $1 RETURNING id`, [id]);
    if (r.rows.length === 0) return res.status(404).json({ mensaje: 'Usuario no encontrado' });
    res.json({ mensaje: 'Usuario eliminado' });
  } catch (e) {
    console.error('DELETE /api/admin/usuarios/:id', e);
    res.status(500).json({ mensaje: 'Error al eliminar usuario' });
  }
});

// ----- Roles -----
app.get('/api/admin/roles', autenticar, soloRoles(['admin']), async (req, res) => {
  try {
    await ensureRolesTable();
    const r = await db.query(`SELECT id, nombre, descripcion FROM inventory.roles ORDER BY id ASC`);
    res.json(r.rows);
  } catch (e) {
    console.error('GET /api/admin/roles', e);
    res.status(500).json({ mensaje: 'Error al obtener roles' });
  }
});

app.post('/api/admin/roles', autenticar, soloRoles(['admin']), async (req, res) => {
  try {
    await ensureRolesTable();
    const { nombre, descripcion } = req.body || {};
    if (!nombre) return res.status(400).json({ mensaje: 'nombre requerido' });
    const r = await db.query(
      `INSERT INTO inventory.roles (nombre, descripcion) VALUES ($1,$2) RETURNING id, nombre, descripcion`,
      [nombre, descripcion || null]
    );
    res.json(r.rows[0]);
  } catch (e) {
    console.error('POST /api/admin/roles', e);
    res.status(500).json({ mensaje: 'Error al crear rol' });
  }
});

app.put('/api/admin/roles/:id', autenticar, soloRoles(['admin']), async (req, res) => {
  try {
    await ensureRolesTable();
    const { id } = req.params;
    const { nombre, descripcion } = req.body || {};
    const r = await db.query(
      `UPDATE inventory.roles SET nombre = COALESCE($1, nombre), descripcion = COALESCE($2, descripcion)
       WHERE id = $3 RETURNING id, nombre, descripcion`,
      [nombre ?? null, descripcion ?? null, id]
    );
    if (r.rows.length === 0) return res.status(404).json({ mensaje: 'Rol no encontrado' });
    res.json(r.rows[0]);
  } catch (e) {
    console.error('PUT /api/admin/roles/:id', e);
    res.status(500).json({ mensaje: 'Error al actualizar rol' });
  }
});

app.delete('/api/admin/roles/:id', autenticar, soloRoles(['admin']), async (req, res) => {
  try {
    await ensureRolesTable();
    const { id } = req.params;
    const r = await db.query(`DELETE FROM inventory.roles WHERE id = $1 RETURNING id`, [id]);
    if (r.rows.length === 0) return res.status(404).json({ mensaje: 'Rol no encontrado' });
    res.json({ mensaje: 'Rol eliminado' });
  } catch (e) {
    console.error('DELETE /api/admin/roles/:id', e);
    res.status(500).json({ mensaje: 'Error al eliminar rol' });
  }
});

// ----- Productos (inventario_venta + inventario_renta) -----
function resolveProductTableByTipo(tipo){
  return tipo === 'venta' ? 'inventory.inventario_venta'
       : tipo === 'renta' ? 'inventory.inventario_renta' : null;
}
async function findProductAndTipoByCodigo(codigo){
  const r1 = await db.query(`SELECT *, 'venta' AS tipo FROM inventory.inventario_venta WHERE codigo_barras = $1`, [codigo]);
  if (r1.rows.length) return { row: r1.rows[0], tipo: 'venta', table: 'inventory.inventario_venta' };
  const r2 = await db.query(`SELECT *, 'renta' AS tipo FROM inventory.inventario_renta WHERE codigo_barras = $1`, [codigo]);
  if (r2.rows.length) return { row: r2.rows[0], tipo: 'renta', table: 'inventory.inventario_renta' };
  return null;
}

app.get('/api/admin/productos', autenticar, soloRoles(['admin']), async (req, res) => {
  try {
    const q = (req.query.q || '').toString().trim();
    const venta = await db.query(`SELECT codigo_barras, descripcion, categoria, stock, 'venta' AS tipo FROM inventory.inventario_venta`);
    const renta = await db.query(`SELECT codigo_barras, descripcion, categoria, stock, 'renta' AS tipo FROM inventory.inventario_renta`);
    let rows = [...venta.rows, ...renta.rows];
    if (q) {
      const ql = q.toLowerCase();
      rows = rows.filter(r =>
        (r.codigo_barras && r.codigo_barras.toLowerCase().includes(ql)) ||
        (r.descripcion && r.descripcion.toLowerCase().includes(ql)) ||
        (r.categoria && r.categoria.toLowerCase().includes(ql)) ||
        (r.tipo && r.tipo.toLowerCase().includes(ql))
      );
    }
    rows = rows.map(r => ({ ...r, id: r.codigo_barras }));
    res.json(rows);
  } catch (e) {
    console.error('GET /api/admin/productos', e);
    res.status(500).json({ mensaje: 'Error al obtener productos' });
  }
});

app.post('/api/admin/productos', autenticar, soloRoles(['admin']), async (req, res) => {
  try {
    const { codigo_barras, descripcion, categoria, tipo, stock } = req.body || {};
    if (!codigo_barras || !tipo) return res.status(400).json({ mensaje: 'codigo_barras y tipo requeridos' });
    const table = resolveProductTableByTipo(tipo);
    if (!table) return res.status(400).json({ mensaje: 'tipo inválido (venta|renta)' });
    const r = await db.query(
      `INSERT INTO ${table} (codigo_barras, descripcion, categoria, stock)
       VALUES ($1,$2,$3,$4) RETURNING codigo_barras, descripcion, categoria, stock`,
      [codigo_barras, descripcion || null, categoria || null, Number(stock)||0]
    );
    res.json({ ...r.rows[0], tipo, id: r.rows[0].codigo_barras });
  } catch (e) {
    console.error('POST /api/admin/productos', e);
    res.status(500).json({ mensaje: 'Error al crear producto' });
  }
});

app.put('/api/admin/productos/:id', autenticar, soloRoles(['admin']), async (req, res) => {
  try {
    const { id } = req.params;
    const { descripcion, categoria, tipo, stock } = req.body || {};
    if (!id) return res.status(400).json({ mensaje: 'id requerido' });
    const found = await findProductAndTipoByCodigo(id);
    if (!found) return res.status(404).json({ mensaje: 'Producto no encontrado' });

    const currentTipo = found.tipo;
    const newTipo = tipo || currentTipo;
    const newTable = resolveProductTableByTipo(newTipo);
    const curTable = found.table;

    if (newTipo === currentTipo) {
      const r = await db.query(
        `UPDATE ${curTable} SET descripcion = COALESCE($1, descripcion), categoria = COALESCE($2, categoria), stock = COALESCE($3, stock)
         WHERE codigo_barras = $4 RETURNING codigo_barras, descripcion, categoria, stock`,
        [descripcion ?? null, categoria ?? null, Number.isFinite(Number(stock)) ? Number(stock) : null, id]
      );
      return res.json({ ...r.rows[0], tipo: currentTipo, id });
    } else {
      const client = await db.connect();
      try {
        await client.query('BEGIN');
        const src = await client.query(`SELECT descripcion, categoria, stock FROM ${curTable} WHERE codigo_barras = $1 FOR UPDATE`, [id]);
        if (!src.rows.length) throw new Error('Producto no encontrado para mover');
        const row = src.rows[0];
        const desc = descripcion ?? row.descripcion;
        const cat = categoria ?? row.categoria;
        const stk = Number.isFinite(Number(stock)) ? Number(stock) : Number(row.stock)||0;
        await client.query(
          `INSERT INTO ${newTable} (codigo_barras, descripcion, categoria, stock) VALUES ($1,$2,$3,$4)`,
          [id, desc, cat, stk]
        );
        await client.query(`DELETE FROM ${curTable} WHERE codigo_barras = $1`, [id]);
        await client.query('COMMIT');
        client.release();
        return res.json({ codigo_barras: id, descripcion: desc, categoria: cat, stock: stk, tipo: newTipo, id });
      } catch (err) {
        try { await client.query('ROLLBACK'); } catch (_) {}
        client.release();
        throw err;
      }
    }
  } catch (e) {
    console.error('PUT /api/admin/productos/:id', e);
    res.status(500).json({ mensaje: 'Error al actualizar producto' });
  }
});

app.delete('/api/admin/productos/:id', autenticar, soloRoles(['admin']), async (req, res) => {
  try {
    const { id } = req.params;
    const r1 = await db.query(`DELETE FROM inventory.inventario_venta WHERE codigo_barras = $1 RETURNING codigo_barras`, [id]);
    const r2 = await db.query(`DELETE FROM inventory.inventario_renta WHERE codigo_barras = $1 RETURNING codigo_barras`, [id]);
    if (r1.rowCount + r2.rowCount === 0) return res.status(404).json({ mensaje: 'Producto no encontrado' });
    res.json({ mensaje: 'Producto eliminado' });
  } catch (e) {
    console.error('DELETE /api/admin/productos/:id', e);
    res.status(500).json({ mensaje: 'Error al eliminar producto' });
  }
});

app.listen(port, () => {
    console.log(`Backend escuchando en http://localhost:${port}`);
});
