# 🏗️ Sistema de Control de Inventario - Andamios Torres

Sistema completo de gestión de inventario para andamios y equipos de construcción, con control de usuarios, roles y auditoría completa.

## ✨ Funcionalidades Principales

### 🔐 Autenticación y Autorización
- **Sistema de login seguro** con JWT
- **Gestión de roles**: Admin, Supervisor, Operario
- **Permisos granulares** por acción
- **Sesiones seguras** con expiración automática

### 📦 Gestión de Inventario
- **Modo Simple**: Un producto a la vez
- **Modo Múltiple**: Varios productos simultáneamente
- **Escáner de códigos QR/Barras** integrado
- **Validación de stock** en tiempo real
- **Prevención de stock negativo**

### 📊 Historial y Auditoría
- **Registro completo** de todas las transacciones
- **Búsqueda avanzada** por fecha, usuario, producto
- **Trazabilidad** de entradas y salidas
- **Reportes detallados** para administradores

### 🚨 Alertas Inteligentes
- **Notificaciones automáticas** de stock bajo
- **Umbrales configurables** por tipo de producto
- **Panel de alertas** para supervisores
- **Resolución de alertas** con comentarios

## 🚀 Instalación

### Prerrequisitos
- Node.js 16+ 
- PostgreSQL 12+
- npm o yarn

### 1. Clonar el repositorio
```bash
git clone <url-del-repositorio>
cd Proyecto_Entradas_Salidas
```

### 2. Instalar dependencias
```bash
npm install
```

### 3. Configurar base de datos
```bash
# Crear base de datos
createdb control_inventario

# Ejecutar script SQL
psql -d control_inventario -f control_inventario.sql
```

### 4. Configurar variables de entorno
Crear archivo `.env`:
```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=control_inventario
DB_USER=postgres
DB_PASSWORD=tu_password
JWT_SECRET=tu_clave_secreta_muy_segura
PORT=3000
```

### 5. Iniciar el servidor
```bash
npm start
# o
node server.js
```

## 🔧 Configuración

### Usuarios por defecto
- **Admin**: `admin` / `12345`
- **Operario**: `operario1` / `12345`
- **Supervisor**: `supervisor1` / `12345`

### Roles y Permisos

#### 👑 Administrador
- Acceso completo al sistema
- Gestión de usuarios y roles
- Reportes y analíticas
- Configuración del sistema

#### 👨‍💼 Supervisor
- Gestión de productos
- Ajustes de stock
- Reportes y alertas
- Historial de transacciones

#### 👷 Operario
- Registro de entradas/salidas
- Consulta de inventario
- Escaneo de códigos

## 📱 Uso del Sistema

### Login
1. Acceder a `http://localhost:3000`
2. Ingresar credenciales de usuario
3. Seleccionar modo de trabajo

### Modo Simple
1. Escanear código de barras/QR
2. Seleccionar tipo (Venta/Renta)
3. Ingresar cantidad
4. Registrar entrada o salida

### Modo Múltiple
1. Agregar filas de materiales
2. Completar información de cada fila
3. Registrar movimientos en lote

## 🔌 API Endpoints

### Autenticación
- `POST /api/auth/login` - Login de usuario

### Inventario
- `GET /api/inventario/:tipo/:codigoBarras` - Obtener producto
- `POST /api/actualizar-stock` - Actualizar stock
- `GET /api/inventario/all` - Listar todos los productos

### Historial
- `GET /api/historial` - Obtener historial de transacciones
- `GET /api/alertas-stock` - Obtener alertas activas
- `PUT /api/alertas-stock/:id/resolver` - Resolver alerta

## 🛡️ Seguridad

- **Autenticación JWT** con expiración automática
- **Validación de permisos** por rol y acción
- **Sanitización de inputs** para prevenir inyección SQL
- **Logs de auditoría** para todas las operaciones
- **CORS configurado** para seguridad web

## 📊 Base de Datos

### Tablas principales
- `usuarios` - Gestión de usuarios y roles
- `inventario_venta` - Productos para venta
- `inventario_renta` - Productos para renta
- `historial_transacciones` - Auditoría completa
- `alertas_stock` - Sistema de alertas

## 🚀 Próximas Funcionalidades

- [ ] Dashboard con gráficos interactivos
- [ ] Exportación de reportes (PDF/CSV)
- [ ] Notificaciones por email
- [ ] API para aplicaciones móviles
- [ ] Integración con sistemas ERP
- [ ] Generación automática de códigos QR

## 🤝 Contribución

1. Fork el proyecto
2. Crear rama para nueva funcionalidad
3. Commit los cambios
4. Push a la rama
5. Abrir Pull Request

## 📄 Licencia

Este proyecto está bajo la Licencia MIT. Ver `LICENSE` para más detalles.

## 📞 Soporte

Para soporte técnico o consultas:
- Email: soporte@andamiostorres.com
- Teléfono: +XX XXX XXX XXXX

---

**Desarrollado con ❤️ para Andamios Torres**
