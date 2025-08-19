const db = require('./db');
const jwt = require('jsonwebtoken');
const config = require('./config'); // CAMBIO: Importar el objeto config completo

// Extraer JWT_SECRET del objeto config
const JWT_SECRET = config.jwt.secret;

// Función para verificar credenciales
async function verificarCredenciales(username, password) {
    try {
        const query = 'SELECT id, username, nombre_completo, rol, password FROM inventory.usuarios WHERE username = $1';
        const result = await db.query(query, [username]);

        if (result.rows.length === 0) {
            return { valido: false, mensaje: 'Usuario no encontrado.' };
        }

        const user = result.rows[0];
        
        // Comparar la contraseña en texto plano
        if (password === user.password) {
            // Generar token JWT
            const token = jwt.sign(
                { id: user.id, username: user.username, rol: user.rol },
                JWT_SECRET,
                { expiresIn: '8h' }
            );
            return { valido: true, usuario: user, token };
        } else {
            return { valido: false, mensaje: 'Contraseña incorrecta.' };
        }
    } catch (error) {
        console.error('Error en verificarCredenciales:', error);
        throw new Error('Error al verificar credenciales.');
    }
}

// Función para verificar el token JWT
function verificarToken(token) {
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        return { valido: true, usuario: decoded };
    } catch (error) {
        console.error('Error al verificar token:', error);
        return { valido: false, mensaje: 'Token inválido o expirado.' };
    }
}

// Función para verificar permisos de rol
function verificarPermisos(usuario, accion) {
    if (!usuario) return false;
    // Permitir compatibilidad si envían directamente el rol
    const rol = typeof usuario === 'string' ? usuario : usuario.rol;
    if (!rol) return false;
    const roleDef = (config.roles || {})[rol];
    if (!roleDef) return false;
    if (!accion) return true; // si no se especifica acción, acceso permitido por rol
    return Array.isArray(roleDef.permisos) && roleDef.permisos.includes(accion);
}

// Función para registrar transacciones en el historial
async function registrarTransaccion(usuarioId, codigoBarras, tipoInventario, operacion, cantidadAnterior, cantidadNueva, observaciones) {
    try {
        const query = `
            INSERT INTO inventory.historial_transacciones (
                usuario_id, codigo_barras, tipo_inventario, operacion,
                cantidad_anterior, cantidad_nueva, cantidad_cambiada, observaciones
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *;
        `;
        const cantidadCambiada = Math.abs(cantidadNueva - cantidadAnterior);
        const values = [usuarioId, codigoBarras, tipoInventario, operacion, cantidadAnterior, cantidadNueva, cantidadCambiada, observaciones];
        await db.query(query, values);
    } catch (error) {
        console.error('Error al registrar transacción:', error);
        // Dependiendo de la criticidad, puedes lanzar el error o solo loggearlo.
    }
}

// Función para verificar alertas de stock
async function verificarAlertasStock(codigoBarras, tipoInventario, stockActual) {
    try {
        // Ejemplo: Obtener umbral mínimo (puedes configurar esto en config.js o en la DB)
        const stockMinimo = (config.alertas && config.alertas.stockMinimo && config.alertas.stockMinimo[tipoInventario]) ?? 5;

        if (stockActual <= stockMinimo) {
            // Verificar si ya existe una alerta activa para este producto y tipo
            const existingAlertQuery = `
                SELECT id FROM inventory.alertas_stock 
                WHERE codigo_barras = $1 AND tipo_inventario = $2 AND estado = 'activa';
            `;
            const existingAlertResult = await db.query(existingAlertQuery, [codigoBarras, tipoInventario]);

            if (existingAlertResult.rows.length === 0) {
                // Si no hay alerta activa, crear una nueva
                const insertAlertQuery = `
                    INSERT INTO inventory.alertas_stock (
                        codigo_barras, tipo_inventario, stock_actual, stock_minimo, estado
                    ) VALUES ($1, $2, $3, $4, 'activa') RETURNING *;
                `;
                await db.query(insertAlertQuery, [codigoBarras, tipoInventario, stockActual, stockMinimo]);
                console.log(`Alerta de stock generada para ${codigoBarras} (${tipoInventario}). Stock actual: ${stockActual}`);
            }
        }
    } catch (error) {
        console.error('Error al verificar alertas de stock:', error);
    }
}

module.exports = {
    verificarCredenciales,
    verificarToken,
    verificarPermisos,
    registrarTransaccion,
    verificarAlertasStock
};
