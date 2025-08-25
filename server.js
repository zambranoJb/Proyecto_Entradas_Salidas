const express = require('express');
const db = require('./db');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const puppeteer = require('puppeteer');
const config = require('./config');
const { verificarCredenciales, registrarTransaccion, verificarAlertasStock } = require('./usuarios');
const { autenticar, autorizar, soloRoles } = require('./middleware');

const app = express();
const port = Number(process.env.PORT || (config.server && config.server.port) || 3000);

// CORS según config
const corsOptions = (config.server && config.server.cors) ? config.server.cors : { origin: '*', credentials: true };
app.use(cors(corsOptions));
app.use(express.json());

// Servir archivos estáticos (public si existe) y, como fallback, el directorio actual
const publicDir = path.join(__dirname, 'public');
app.use(express.static(publicDir));
app.use(express.static(__dirname));

// Ruta raíz: entregar index.html si existe
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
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

app.listen(port, () => {
    console.log(`Backend escuchando en http://localhost:${port}`);
});
