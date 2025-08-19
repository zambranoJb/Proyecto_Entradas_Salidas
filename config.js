// Configuración del sistema
module.exports = {
    // Configuración de la base de datos
    database: {
        host: process.env.DB_HOST || '0.0.0.0',
        port: process.env.DB_PORT || 5432,
        database: process.env.DB_NAME || 'control_inventario',
        user: process.env.DB_USER || 'postgres',
        password: process.env.DB_PASSWORD || 'Zambrano20'
    },
    
    // Configuración JWT
    jwt: {
        secret: process.env.JWT_SECRET || 'andamios_torres_secret_key_2024',
        expiresIn: process.env.JWT_EXPIRES_IN || '8h'
    },
    
    // Configuración del servidor
    server: {
        port: process.env.PORT || 3000,
        cors: {
            origin: process.env.CORS_ORIGIN || '*',
            credentials: true
        }
    },
    
    // Configuración de alertas
    alertas: {
        stockMinimo: {
            venta: 10,
            renta: 5
        },
        notificaciones: {
            email: process.env.EMAIL_ENABLED === 'true',
            webhook: process.env.WEBHOOK_URL
        }
    },
    
    // Configuración de paginación
    paginacion: {
        historialLimit: 100,
        inventarioLimit: 50
    },
    
    // Configuración de roles y permisos
    roles: {
        admin: {
            nombre: 'Administrador',
            permisos: [
                'crear_producto', 'editar_producto', 'eliminar_producto', 
                'ajustar_stock', 'generar_reportes', 'gestionar_usuarios',
                'ver_historial', 'gestionar_alertas'
            ]
        },
        supervisor: {
            nombre: 'Supervisor',
            permisos: [
                'crear_producto', 'editar_producto', 'ajustar_stock', 
                'generar_reportes', 'ver_historial', 'gestionar_alertas'
            ]
        },
        operario: {
            nombre: 'Operario',
            permisos: [
                'registrar_entrada', 'registrar_salida', 'ver_inventario'
            ]
        }
    }
};
