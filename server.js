const express = require('express');
const db = require('./db');
const cors = require('cors');
const path = require('path');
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

// Función auxiliar para obtener el nombre de la tabla
function getTableName(tipo) {
    if (tipo === 'venta') return 'inventory.inventario_venta';
    if (tipo === 'renta') return 'inventory.inventario_renta';
    return null;
}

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
    if (typeof cantidad !== 'number' || !Number.isFinite(cantidad) || cantidad <= 0) {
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

        const stockAnterior = stockActual.rows[0].stock || 0;
        let query;
        let nuevoStock;

        if (operacion === 'salida') {
            // Verificar stock suficiente
            if (stockAnterior < cantidad) {
                return res.status(400).json({ 
                    mensaje: `Stock insuficiente. Disponible: ${stockAnterior}, Solicitado: ${cantidad}` 
                });
            }
            
            // Evitar negativos y tratar NULL como 0
            query = 'UPDATE ' + tableName + ' SET stock = GREATEST(COALESCE(stock,0) - $1, 0) WHERE codigo_barras = $2 RETURNING *';
            nuevoStock = Math.max(stockAnterior - cantidad, 0);
        } else if (operacion === 'entrada') {
            query = 'UPDATE ' + tableName + ' SET stock = COALESCE(stock,0) + $1 WHERE codigo_barras = $2 RETURNING *';
            nuevoStock = stockAnterior + cantidad;
        } else {
            return res.status(400).json({ mensaje: 'Operación no válida' });
        }

        const result = await db.query(query, [cantidad, codigoBarras]);
        
        if (result.rows.length > 0) {
            // Registrar transacción en historial
            await registrarTransaccion(
                usuarioId, 
                codigoBarras, 
                tipo, 
                operacion, 
                stockAnterior, 
                nuevoStock, 
                observaciones
            );

            // Verificar alertas de stock
            await verificarAlertasStock(codigoBarras, tipo, nuevoStock);

            res.json({ 
                mensaje: `Operación exitosa. Nuevo stock: ${nuevoStock}`, 
                nuevoStock: nuevoStock,
                stockAnterior: stockAnterior,
                cantidadCambiada: cantidad,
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
