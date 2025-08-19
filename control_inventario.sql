-- Script generado automáticamente
-- Origen: 'Avance (1).xlsm' (hojas: 'INVENTARIO VENTA' and 'INVENTARIO RENTA')
-- Fecha de generación: 2025-08-09 16:57:35
-- Nota: Este script crea todas las tablas necesarias en el esquema "inventory" y luego inserta los registros iniciales.
--       Asegúrate de ejecutar esto con un usuario con permisos para crear esquemas/tablas.
SET client_encoding = 'UTF8';

BEGIN;

CREATE SCHEMA IF NOT EXISTS inventory;

SET search_path = inventory, public;

-- Tabla para inventario de venta
CREATE TABLE IF NOT EXISTS inventario_venta (
    id SERIAL PRIMARY KEY,
    codigo_barras TEXT,
    descripcion TEXT,
    localizacion TEXT,
    stock NUMERIC(12,2),
    no_rack TEXT
);

-- Tabla para inventario de renta
CREATE TABLE IF NOT EXISTS inventario_renta (
    id SERIAL PRIMARY KEY,
    codigo_barras TEXT,
    descripcion TEXT,
    localizacion TEXT,
    stock NUMERIC(12,2),
    no_rack TEXT
);

-- Tabla de usuarios y roles
CREATE TABLE IF NOT EXISTS usuarios (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    nombre_completo VARCHAR(100) NOT NULL,
    email VARCHAR(100),
    rol VARCHAR(20) NOT NULL CHECK (rol IN ('admin', 'operario', 'supervisor')),
    activo BOOLEAN DEFAULT true,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ultimo_acceso TIMESTAMP
);

-- CAMBIO: Renombrar la columna password_hash a password si existe
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'inventory' AND table_name = 'usuarios' AND column_name = 'password_hash'
    ) THEN
        ALTER TABLE inventory.usuarios RENAME COLUMN password_hash TO password;
    END IF;
END $$
;

-- Tabla de historial de transacciones
CREATE TABLE IF NOT EXISTS historial_transacciones (
    id SERIAL PRIMARY KEY,
    usuario_id INTEGER REFERENCES usuarios(id),
    codigo_barras TEXT NOT NULL,
    tipo_inventario VARCHAR(20) NOT NULL CHECK (tipo_inventario IN ('venta', 'renta')),
    operacion VARCHAR(20) NOT NULL CHECK (operacion IN ('entrada', 'salida')),
    cantidad_anterior NUMERIC(12,2),
    cantidad_nueva NUMERIC(12,2),
    cantidad_cambiada NUMERIC(12,2),
    fecha_transaccion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    observaciones TEXT
);

-- Tabla de alertas de stock
CREATE TABLE IF NOT EXISTS alertas_stock (
    id SERIAL PRIMARY KEY,
    codigo_barras TEXT NOT NULL,
    tipo_inventario VARCHAR(20) NOT NULL,
    stock_actual NUMERIC(12,2),
    stock_minimo NUMERIC(12,2),
    estado VARCHAR(20) DEFAULT 'activa' CHECK (estado IN ('activa', 'resuelta', 'desactivada')),
    fecha_alerta TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_resolucion TIMESTAMP
);

-- Inserts para INVENTARIO VENTA
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('266AGC-0001', 'ABAZADERA GIRATORIA CON CUÑA', 'ALMACÉN', 0, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('275VC21-0002', 'ABRAZADERA CON ESPIGA (RSC)', 'ALMACÉN', 0, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('233AFFB-0003', 'ABRAZADERA FIJA FORJADA TIPO BRITANICO', 'ALMACÉN', 0, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('232AGFB-0004', 'ABRAZADERA GIRATORIA FORJADA TIPO BRITANICO', 'ALMACÉN', 3641, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('194AR12-0005', 'ADAPTADOR PARA RODAJA DE 12" (RLCA)', 'ALMACÉN', 78, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('214AC-0006', 'ANCLA COLETA (PTPU)', 'ALMACÉN', 0, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('177API-0007', 'ANDAMIO PLEGABLE PARA INTERIORES', 'ALMACÉN', 1, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('107M6X6-0008', 'BASE DE MARCO 6X6', 'ALMACÉN', 0, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('145BP140MA-0100', 'BASE PLEGABLE DE 1.40M DE ALTURA', 'ALMACÉN', 14, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('155BP1MA-0101', 'BASE PLEGABLE DE 1M DE ALTURA', 'ALMACÉN', 3, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('171BPT50CMA-0102', 'BASE PLEGABLE PARA TEMPLETE DE 50CM DE ALTURA', 'ALMACÉN', 0, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('264CDCD-0009', 'CABEZAL DE DIAGONAL CON CUÑA (DERECHO)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('265CDCI-0010', 'CABEZAL DE DIAGONAL CON CUÑA (IZQUIERDO)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('199CVT48-0011', 'CANDADO DE VIGA PARA TUBO DE 48.3mm (CSGC)', 'ALMACÉN', 4000, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('110CE-0012', 'COPLE DE ENSAMBLE', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('260CEA-0013', 'COPLE DE ENSAMBLE CON ANILLO', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('157CB-0103', 'CORONA BASE', 'ALMACÉN', 0, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('111C229-0014', 'CRUCETA 229', 'ALMACÉN', 296, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('112C250-0015', 'CRUCETA 250', 'ALMACÉN', 30, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('219DCL10-0016', 'DIAGONAL CONTRAVENTEO PARA LARGUERO DE 10´(RLVD100)', 'ALMACÉN', 259, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('224DCL3-0017', 'DIAGONAL CONTRAVENTEO PARA LARGUERO DE 3´(RLVD30)', 'ALMACÉN', 341, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('182DCL5-0018', 'DIAGONAL CONTRAVENTEO PARA LARGUERO DE 5´(RLVD50)', 'ALMACÉN', 57, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('181DCL7-0019', 'DIAGONAL CONTRAVENTEO PARA LARGUERO DE 7´(RLVD70)', 'ALMACÉN', 360, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('181DCL7-0019-001', 'DIAGONAL CONTRAVENTEO PARA LARGUERO DE 7´(RLVD70)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('181DCL7-0019-002', 'DIAGONAL CONTRAVENTEO PARA LARGUERO DE 7´(RLVD70)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('162E1MAD-0020', 'ESCALERA 1M. PARA ANDAMIO DIRECCIONAL (STIN1M)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('113EIZ-0021', 'ESCALERA INTERNA "Z"', 'ALMACÉN', 0, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('225EM10-0022', 'ESCALERA MARINA 10´(3M)(17W10)', 'ALMACÉN', 166, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('228EM5-0023', 'ESCALERA MARINA 5´(1.52M)(17W5)', 'ALMACÉN', 119, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('184EM6-0024', 'ESCALERA MARINA 6´(1.80)(17W6)', 'ALMACÉN', 151, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('184EM6-0024-001', 'ESCALERA MARINA 6´(1.80)(17W6)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('184EM6-0024-002', 'ESCALERA MARINA 6´(1.80)(17W6)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('184EM6-0024-003', 'ESCALERA MARINA 6´(1.80)(17W6)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('230EM8-0025', 'ESCALERA MARINA 8´(2.40M)(17W8)', 'ALMACÉN', 50, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('211EPEL-0026', 'ESCALERA PARA PLATAFORMA DE ESCOTILLA LARGA', 'ALMACÉN', 110, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('211EPEL-0026-001', 'ESCALERA PARA PLATAFORMA DE ESCOTILLA LARGA', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('211EPEL-0026-002', 'ESCALERA PARA PLATAFORMA DE ESCOTILLA LARGA', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('211EPEL-0026-003', 'ESCALERA PARA PLATAFORMA DE ESCOTILLA LARGA', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('174T50CMA-0104', 'ESCALERA PARA TEMPLETE DE 50CM DE ALTURA', 'ALMACÉN', 2, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('250ERID7P-0027', 'ESCALERA RECTA INTERNA D-7 CON PASAMANOS (STIN7)', 'ALMACÉN', 67, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('156ERT1M-0028', 'ESCALERA RECTA PARA TEMPLETE DE 1M DE ALTURA', 'ALMACÉN', 1, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('99GR-0029', 'GANCHOS DE RODAPIE', 'ALMACÉN', 388, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('283GR-0030', 'GRAPA ROSETA', 'ALMACÉN', 0, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('271LH1-0031', 'LARGUERO HORIZONTAL 1.15M', 'ALMACÉN', 0, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('218LH10-0032', 'LARGUERO HORIZONTAL 10´(3.05M)(RH100)', 'ALMACÉN', 508, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('243LH2-0033', 'LARGUERO HORIZONTAL 2´(61CM)(RH20)', 'ALMACÉN', 97, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('242LH3-0034', 'LARGUERO HORIZONTAL 3´(91CM)(RH30)', 'ALMACÉN', 538, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('244LH4-0035', 'LARGUERO HORIZONTAL 4´(1.21M)(RH40)', 'ALMACÉN', 0, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('180LH5-0036', 'LARGUERO HORIZONTAL 5´(1.52M)(RH50)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('179LH7-0037', 'LARGUERO HORIZONTAL 7´(2.13M)(RH70)', 'ALMACÉN', 1112, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('179LH7-0037-001', 'LARGUERO HORIZONTAL 7´(2.13M)(RH70)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('179LH7-0037-002', 'LARGUERO HORIZONTAL 7´(2.13M)(RH70)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('231LHR10-0038', 'LARGUERO HORIZONTAL REFORZADO 10´(HR100)', 'ALMACÉN', 70, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('223LHR7-0039', 'LARGUERO HORIZONTAL REFORZADO 7´(HR70)', 'ALMACÉN', 41, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('246LM2P-0040', 'LARGUERO PARA MENSULA 2 PLATAFORMAS (RH590)', 'ALMACÉN', 7, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('198LM3P-0041', 'LARGUERO PARA MENSULA 3 PLATAFORMAS (RH831)', 'ALMACÉN', 71, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('116M100-0042', 'MARCO 100', 'PRODUCCIÓN', 0, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('114M150-0043', 'MARCO 150', 'PRODUCCIÓN', 75, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('115M200-0044', 'MARCO 200', 'PRODUCCIÓN', 14, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('226M2P-0045', 'MENSULA PARA 2 PLATAFORMAS (RM2P) (RH20)', 'ALMACÉN', 0, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('197M3P-0046', 'MENSULA PARA 3 PLATAFORMAS (RM3P)', 'ALMACÉN', 0, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('196PEEA-0047', 'PLATAFORMA CON ESCOTILLA Y ESCALERA DE ALUMINIO(RPEA7)', 'ALMACÉN', 20, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('187PA10BP-0048', 'PLATAFORMA DE ACERO 10´ BAJO PERFIL (DEP100)', 'ALMACÉN', 0, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('217PA7BP-0049', 'PLATAFORMA DE ACERO 7´ BAJO PERFIL (DEP70)', 'ALMACÉN', 28, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('152PAAD-0050', 'PLATAFORMA DE ACERO ANTIDERRAPANTE DRENANTE', 'ALMACÉN', 322, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('152PAAD-0050-001', 'PLATAFORMA DE ACERO ANTIDERRAPANTE DRENANTE', 'ALMACÉN', 19, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('152PAAD-0050-002', 'PLATAFORMA DE ACERO ANTIDERRAPANTE DRENANTE', 'ALMACÉN', 33, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('152PAAD-0050-003', 'PLATAFORMA DE ACERO ANTIDERRAPANTE DRENANTE', 'ALMACÉN', 33, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('152PAAD-0050-004', 'PLATAFORMA DE ACERO ANTIDERRAPANTE DRENANTE', 'ALMACÉN', 34, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('152PAAD-0050-005', 'PLATAFORMA DE ACERO ANTIDERRAPANTE DRENANTE', 'ALMACÉN', 36, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('152PAAD-0050-006', 'PLATAFORMA DE ACERO ANTIDERRAPANTE DRENANTE', 'ALMACÉN', 34, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('152PAAD-0050-007', 'PLATAFORMA DE ACERO ANTIDERRAPANTE DRENANTE', 'ALMACÉN', 32, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('152PAAD-0050-008', 'PLATAFORMA DE ACERO ANTIDERRAPANTE DRENANTE', 'ALMACÉN', 31, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('152PAAD-0050-009', 'PLATAFORMA DE ACERO ANTIDERRAPANTE DRENANTE', 'ALMACÉN', 36, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('152PAAD-0050-010', 'PLATAFORMA DE ACERO ANTIDERRAPANTE DRENANTE', 'ALMACÉN', 34, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('208PAE-0051', 'PLATAFORMA DE ACERO CON ESCOTILLA', 'ALMACÉN', 14, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('195PA7X13CMPA-0052', 'PLATAFORMA DE AJUSTE 7´X13 CM PERFIL ALTO (SSP7X13)', 'ALMACÉN', 50, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('278PA10-0053', 'PLATAFORMA DE ALUMINIO 10´', 'ALMACÉN', 59, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('278PA10-0053-001', 'PLATAFORMA DE ALUMINIO 10´', 'ALMACÉN', 10, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('278PA10-0053-002', 'PLATAFORMA DE ALUMINIO 10´', 'ALMACÉN', 26, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('278PA10-0053-003', 'PLATAFORMA DE ALUMINIO 10´', 'ALMACÉN', 23, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('277PA7-0054', 'PLATAFORMA DE ALUMINIO 7´', 'ALMACÉN', 469, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('277PA7-0054-001', 'PLATAFORMA DE ALUMINIO 7´', 'ALMACÉN', 26, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('277PA7-0054-002', 'PLATAFORMA DE ALUMINIO 7´', 'ALMACÉN', 26, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('277PA7-0054-003', 'PLATAFORMA DE ALUMINIO 7´', 'ALMACÉN', 24, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('277PA7-0054-004', 'PLATAFORMA DE ALUMINIO 7´', 'ALMACÉN', 26, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('277PA7-0054-005', 'PLATAFORMA DE ALUMINIO 7´', 'ALMACÉN', 25, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('277PA7-0054-006', 'PLATAFORMA DE ALUMINIO 7´', 'ALMACÉN', 26, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('277PA7-0054-007', 'PLATAFORMA DE ALUMINIO 7´', 'ALMACÉN', 24, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('277PA7-0054-008', 'PLATAFORMA DE ALUMINIO 7´', 'ALMACÉN', 24, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('277PA7-0054-009', 'PLATAFORMA DE ALUMINIO 7´', 'ALMACÉN', 22, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('277PA7-0054-010', 'PLATAFORMA DE ALUMINIO 7´', 'ALMACÉN', 26, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('277PA7-0054-011', 'PLATAFORMA DE ALUMINIO 7´', 'ALMACÉN', 26, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('277PA7-0054-012', 'PLATAFORMA DE ALUMINIO 7´', 'ALMACÉN', 26, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('277PA7-0054-013', 'PLATAFORMA DE ALUMINIO 7´', 'ALMACÉN', 26, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('277PA7-0054-014', 'PLATAFORMA DE ALUMINIO 7´', 'ALMACÉN', 26, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('277PA7-0054-015', 'PLATAFORMA DE ALUMINIO 7´', 'ALMACÉN', 26, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('277PA7-0054-016', 'PLATAFORMA DE ALUMINIO 7´', 'ALMACÉN', 10, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('277PA7-0054-017', 'PLATAFORMA DE ALUMINIO 7´', 'ALMACÉN', 26, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('277PA7-0054-018', 'PLATAFORMA DE ALUMINIO 7´', 'ALMACÉN', 24, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('277PA7-0054-019', 'PLATAFORMA DE ALUMINIO 7´', 'ALMACÉN', 30, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('277PA7-0054-020', 'PLATAFORMA DE ALUMINIO 7´', 'ALMACÉN', 3, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('202PM45CM-0055', 'PLATAFORMA DE MADERA 45CM', 'ALMACÉN', 18, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('119PM48CM-0056', 'PLATAFORMA DE MADERA 48CM', 'ALMACÉN', 37, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('240PEE7BP-0057', 'PLATAFORMA ESCOTILLA Y ESCALERA 7´BAJO PERFIL (PEPB7)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('189PM10PA-0058', 'PLATAFORMA METALICA 10´ PERFIL ALTO (SSP100)', 'ALMACÉN', 2125, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('189PM10PA-0058-001', 'PLATAFORMA METALICA 10´ PERFIL ALTO (SSP100)', 'ALMACÉN', 74, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('189PM10PA-0058-002', 'PLATAFORMA METALICA 10´ PERFIL ALTO (SSP100)', 'ALMACÉN', 77, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('189PM10PA-0058-003', 'PLATAFORMA METALICA 10´ PERFIL ALTO (SSP100)', 'ALMACÉN', 100, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('189PM10PA-0058-004', 'PLATAFORMA METALICA 10´ PERFIL ALTO (SSP100)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('189PM10PA-0058-005', 'PLATAFORMA METALICA 10´ PERFIL ALTO (SSP100)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('189PM10PA-0058-006', 'PLATAFORMA METALICA 10´ PERFIL ALTO (SSP100)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('189PM10PA-0058-007', 'PLATAFORMA METALICA 10´ PERFIL ALTO (SSP100)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('189PM10PA-0058-008', 'PLATAFORMA METALICA 10´ PERFIL ALTO (SSP100)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('189PM10PA-0058-009', 'PLATAFORMA METALICA 10´ PERFIL ALTO (SSP100)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('189PM10PA-0058-010', 'PLATAFORMA METALICA 10´ PERFIL ALTO (SSP100)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('189PM10PA-0058-011', 'PLATAFORMA METALICA 10´ PERFIL ALTO (SSP100)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('189PM10PA-0058-012', 'PLATAFORMA METALICA 10´ PERFIL ALTO (SSP100)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('189PM10PA-0058-013', 'PLATAFORMA METALICA 10´ PERFIL ALTO (SSP100)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('189PM10PA-0058-014', 'PLATAFORMA METALICA 10´ PERFIL ALTO (SSP100)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('189PM10PA-0058-015', 'PLATAFORMA METALICA 10´ PERFIL ALTO (SSP100)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('189PM10PA-0058-016', 'PLATAFORMA METALICA 10´ PERFIL ALTO (SSP100)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('189PM10PA-0058-017', 'PLATAFORMA METALICA 10´ PERFIL ALTO (SSP100)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('189PM10PA-0058-018', 'PLATAFORMA METALICA 10´ PERFIL ALTO (SSP100)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('189PM10PA-0058-019', 'PLATAFORMA METALICA 10´ PERFIL ALTO (SSP100)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('189PM10PA-0058-020', 'PLATAFORMA METALICA 10´ PERFIL ALTO (SSP100)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('189PM10PA-0058-021', 'PLATAFORMA METALICA 10´ PERFIL ALTO (SSP100)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('189PM10PA-0058-022', 'PLATAFORMA METALICA 10´ PERFIL ALTO (SSP100)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('189PM10PA-0058-023', 'PLATAFORMA METALICA 10´ PERFIL ALTO (SSP100)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('189PM10PA-0058-024', 'PLATAFORMA METALICA 10´ PERFIL ALTO (SSP100)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('189PM10PA-0058-025', 'PLATAFORMA METALICA 10´ PERFIL ALTO (SSP100)', 'ALMACÉN', 75, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('189PM10PA-0058-026', 'PLATAFORMA METALICA 10´ PERFIL ALTO (SSP100)', 'ALMACÉN', 70, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('189PM10PA-0058-027', 'PLATAFORMA METALICA 10´ PERFIL ALTO (SSP100)', 'ALMACÉN', 49, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('124PM3PA-0059', 'PLATAFORMA METALICA 3´ PERFIL ALTO (SSP30)', 'ALMACÉN', 155, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('124PM3PA-0059-001', 'PLATAFORMA METALICA 3´ PERFIL ALTO (SSP30)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('124PM3PA-0059-002', 'PLATAFORMA METALICA 3´ PERFIL ALTO (SSP30)', 'ALMACÉN', 75, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('249PM5PA-0060', 'PLATAFORMA METALICA 5´ PERFIL ALTO (SSP50)', 'ALMACÉN', 512, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('249PM5PA-0060-001', 'PLATAFORMA METALICA 5´ PERFIL ALTO (SSP50)', 'ALMACÉN', 32, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('249PM5PA-0060-002', 'PLATAFORMA METALICA 5´ PERFIL ALTO (SSP50)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('249PM5PA-0060-003', 'PLATAFORMA METALICA 5´ PERFIL ALTO (SSP50)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('249PM5PA-0060-004', 'PLATAFORMA METALICA 5´ PERFIL ALTO (SSP50)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('249PM5PA-0060-005', 'PLATAFORMA METALICA 5´ PERFIL ALTO (SSP50)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('249PM5PA-0060-006', 'PLATAFORMA METALICA 5´ PERFIL ALTO (SSP50)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('249PM5PA-0060-007', 'PLATAFORMA METALICA 5´ PERFIL ALTO (SSP50)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('248PM7N-0061', 'PLATAFORMA METALICA 7´ NACIONAL', 'ALMACÉN', 390, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('248PM7N-0061-001', 'PLATAFORMA METALICA 7´ NACIONAL', 'ALMACÉN', 88, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('248PM7N-0061-002', 'PLATAFORMA METALICA 7´ NACIONAL', 'ALMACÉN', 88, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('248PM7N-0061-003', 'PLATAFORMA METALICA 7´ NACIONAL', 'ALMACÉN', 88, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('248PM7N-0061-004', 'PLATAFORMA METALICA 7´ NACIONAL', 'ALMACÉN', 88, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('248PM7N-0061-005', 'PLATAFORMA METALICA 7´ NACIONAL', 'ALMACÉN', 38, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('248PM7PA-0061', 'PLATAFORMA METALICA 7´ PERFIL ALTO (SSP70)', 'ALMACÉN', 2281, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('248PM7PA-0061-001', 'PLATAFORMA METALICA 7´ PERFIL ALTO (SSP70)', 'ALMACÉN', 41, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('248PM7PA-0061-002', 'PLATAFORMA METALICA 7´ PERFIL ALTO (SSP70)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('248PM7PA-0061-003', 'PLATAFORMA METALICA 7´ PERFIL ALTO (SSP70)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('248PM7PA-0061-004', 'PLATAFORMA METALICA 7´ PERFIL ALTO (SSP70)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('248PM7PA-0061-005', 'PLATAFORMA METALICA 7´ PERFIL ALTO (SSP70)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('248PM7PA-0061-006', 'PLATAFORMA METALICA 7´ PERFIL ALTO (SSP70)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('248PM7PA-0061-007', 'PLATAFORMA METALICA 7´ PERFIL ALTO (SSP70)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('248PM7PA-0061-008', 'PLATAFORMA METALICA 7´ PERFIL ALTO (SSP70)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('248PM7PA-0061-009', 'PLATAFORMA METALICA 7´ PERFIL ALTO (SSP70)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('248PM7PA-0061-010', 'PLATAFORMA METALICA 7´ PERFIL ALTO (SSP70)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('248PM7PA-0061-011', 'PLATAFORMA METALICA 7´ PERFIL ALTO (SSP70)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('248PM7PA-0061-012', 'PLATAFORMA METALICA 7´ PERFIL ALTO (SSP70)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('248PM7PA-0061-013', 'PLATAFORMA METALICA 7´ PERFIL ALTO (SSP70)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('248PM7PA-0061-014', 'PLATAFORMA METALICA 7´ PERFIL ALTO (SSP70)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('248PM7PA-0061-015', 'PLATAFORMA METALICA 7´ PERFIL ALTO (SSP70)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('248PM7PA-0061-016', 'PLATAFORMA METALICA 7´ PERFIL ALTO (SSP70)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('248PM7PA-0061-017', 'PLATAFORMA METALICA 7´ PERFIL ALTO (SSP70)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('248PM7PA-0061-018', 'PLATAFORMA METALICA 7´ PERFIL ALTO (SSP70)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('248PM7PA-0061-019', 'PLATAFORMA METALICA 7´ PERFIL ALTO (SSP70)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('248PM7PA-0061-020', 'PLATAFORMA METALICA 7´ PERFIL ALTO (SSP70)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('248PM7PA-0061-021', 'PLATAFORMA METALICA 7´ PERFIL ALTO (SSP70)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('248PM7PA-0061-022', 'PLATAFORMA METALICA 7´ PERFIL ALTO (SSP70)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('248PM7PA-0061-023', 'PLATAFORMA METALICA 7´ PERFIL ALTO (SSP70)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('248PM7PA-0061-024', 'PLATAFORMA METALICA 7´ PERFIL ALTO (SSP70)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('248PM7PA-0061-025', 'PLATAFORMA METALICA 7´ PERFIL ALTO (SSP70)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('248PM7PA-0061-026', 'PLATAFORMA METALICA 7´ PERFIL ALTO (SSP70)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('248PM7PA-0061-027', 'PLATAFORMA METALICA 7´ PERFIL ALTO (SSP70)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('248PM7PA-0061-028', 'PLATAFORMA METALICA 7´ PERFIL ALTO (SSP70)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('248PM7PA-0061-029', 'PLATAFORMA METALICA 7´ PERFIL ALTO (SSP70)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('108PBS-0063', 'POSTE PARA BARANDAL DE SEGURIDAD', 'ALMACÉN', 0, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('270PVE1-0064', 'POSTE VERTICAL CON ESPIGA 1.5M (RV411)', 'ALMACÉN', 240, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('193PVE1M-0065', 'POSTE VERTICAL CON ESPIGA 1M (RV33)', 'ALMACÉN', 393, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('193PVE1M-0065-001', 'POSTE VERTICAL CON ESPIGA 1M (RV33)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('193PVE1M-0065-002', 'POSTE VERTICAL CON ESPIGA 1M (RV33)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('213PVE2M-0066', 'POSTE VERTICAL CON ESPIGA 2M (RV66)', 'ALMACÉN', 613, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('213PVE2M-0066-001', 'POSTE VERTICAL CON ESPIGA 2M (RV66)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('213PVE2M-0066-002', 'POSTE VERTICAL CON ESPIGA 2M (RV66)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('213PVE2M-0066-003', 'POSTE VERTICAL CON ESPIGA 2M (RV66)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('213PVE2M-0066-004', 'POSTE VERTICAL CON ESPIGA 2M (RV66)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('178PVE3M-0067', 'POSTE VERTICAL CON ESPIGA 3M (RV910)', 'ALMACÉN', 302, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('178PVE3M-0067-001', 'POSTE VERTICAL CON ESPIGA 3M (RV910)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('178PVE3M-0067-002', 'POSTE VERTICAL CON ESPIGA 3M (RV910)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('276PS-0068', 'PUERTA DE SEGURIDAD (RCW)', 'ALMACÉN', 40, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('137RTC1X1P-0069', 'RACK DE TUBO CUADRADO 1.05X1.05X1.1M PINTADO', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('120RA10-0070', 'RODAJA ANDAMIO 10"', 'ALMACÉN', 0, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('190RA12-0071', 'RODAJA ANDAMIO 12" (RW12X3)', 'ALMACÉN', 78, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('139R8FD-0072', 'RODAJA DE 8´ FRENO DOBLE', 'ALMACÉN', 0, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('121R8NHTT-0073', 'RODAJA DE 8´ NACIONAL HULE TIPO TRACTOR', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('186RPR8-0074', 'RODAJA DE POLIURETANO ROJO 8" (RW8X2)', 'ALMACÉN', 436, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('272RPR8X8TAS-0075', 'RODAJA DE POLIURETANO ROJO 8"X2" CON TORNILLO DE AJUSTE SOLIDO', 'ALMACÉN', 0, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('299RAP-0076', 'RODAJA PARA ANDAMIO PEGABLE (RAP)', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('170R1M5P-0077', 'RODAPIE 1.20M PARA 5 PLATAFORMA (USTB5P)', 'ALMACÉN', 0, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('221R10-0078', 'RODAPIE 10´(USTB100)', 'ALMACÉN', 52, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('207R5-0079', 'RODAPIE 5´(USTB50)', 'ALMACÉN', 304, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('167R50CM2P-0080', 'RODAPIE 50CM PARA 2 PLATAFORMAS (USTB2P)', 'ALMACÉN', 0, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('206R7-0081', 'RODAPIE 7´ (USTB70)', 'ALMACÉN', 279, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('16672CM3P-0082', 'RODAPIE 72CM PARA 3 PLATAFORMAS (USTB3P)', 'ALMACÉN', 58, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('238R80CM-0083', 'RODAPIE 80CM (USTB80)', 'ALMACÉN', 627, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('399R60CM-0084', 'RODAPIE DE 60CM (RDP60)', 'ALMACÉN', 2, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('183RB-0085', 'ROSETA BASE (RBL)', 'ALMACÉN', 1296, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('185SEM-0086', 'SEGURO ESCALERA MARINA (17W)', 'ALMACÉN', 71, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('143T1X1-0087', 'TARIMA 1.2 X 1.25', 'ALMACÉN', 0, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('204TABH-0088', 'TORNILLO DE AJUSTE CON BASE HUECO (CSJB610)', 'ALMACÉN', 964, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('123TABS-0089', 'TORNILLO DE AJUSTE CON BASE SOLIDO (BPLJBC)', 'ALMACÉN', 811, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('153TAT-0090', 'TORNILLO DE AJUSTE CON TUBO (BPLEC)', 'ALMACÉN', 0, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('133TBS1M-0091', 'TUBO BARANDAL DE SEGURIDAD 1.57M', 'ALMACÉN', 80, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('132TBS2M-0092', 'TUBO BARANDAL DE SEGURIDAD 2.19M', 'ALMACÉN', 67, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('127TLA1X1-0093', 'TUBO LARGUERO PARA ABRAZADERA 1 1/2 X 1.10M', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('129TLA1X2-0094', 'TUBO LARGUERO PARA ABRAZADERA 1 1/2 X 2.10M', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('128TLA1X2-0095', 'TUBO LARGUERO PARA ABRAZADERA 1 1/2 X 2.20M', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('274TLA1X3-0096', 'TUBO LARGUERO PARA ABRAZADERA 1 1/2 X 3M', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('131TP-0097', 'TUBO PASAMANOS', 'ALMACÉN', 29, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('220VC14-0098', 'VIGA CELOSIA 14´(RVC14)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_venta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('275VC21-0099', 'VIGA CELOSIA 21´(6M)', 'ALMACÉN', NULL, NULL);

-- Inserts para INVENTARIO RENTA
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('266AGC-REN-0001', 'ABRAZADERA FIJA FORJADA TIPO BRITANICO', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('275VC21-REN-0002', 'ABRAZADERA GIRATORIA CON CUÑA', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('232AGFB-REN-0003', 'ABRAZADERA GIRATORIA FORJADA TIPO BRITANICO', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('194AR12-REN-0004', 'ADAPTADOR PARA RODAJA DE 12"(RLCA)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('214AC-REN-0005', 'ANCLA COLETA (PTPU)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('177API-REN-0006', 'ANDAMIO PLEGABLE PARA INTERIORES', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('107M6X6-REN-0007', 'BASE DE MARCO 6" X 6"', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('199CVT48-REN-0008', 'CANDADO DE VIGA PARA TUBO DE 48.3mm(CSGC)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('110CE-REN-0009', 'COPLE DE ENSAMBLE', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('111C229-REN-0010', 'CRUCETA 229', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('112C250-REN-0011', 'CRUCETA 250', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('219DCL10-REN-0012', 'DIAGONAL CONTRAVENTEO PARA LARGUERO DE 10´(RLVD100)', 'ALMACÉN', 32, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('224DCL3-REN-0013', 'DIAGONAL CONTRAVENTEO PARA LARGUERO DE 3´(RLVD30)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('182DCL5-REN-0014', 'DIAGONAL CONTRAVENTEO PARA LARGUERO DE 5´(RLVD50)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('181DCL7-REN-0015', 'DIAGONAL CONTRAVENTEO PARA LARGUERO DE 7´(RLVD70)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('113EIZ-REN-0016', 'ESCALERA INTERNA "Z"', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('225EM10-REN-0017', 'ESCALERA MARINA 10´(3m)(17W10)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('228EM5-REN-0018', 'ESCALERA MARINA 5´(1.52m)(17W5)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('184EM6-REN-0019', 'ESCALERA MARINA 6´(1.80m)(17W6)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('230EM8-REN-0020', 'ESCALERA MARINA 8´(2.40m)(17W8)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('211EPEL-REN-0021', 'ESCALERA PARA PLATAFORMA DE ESCOTILLA LARGA', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('250ERID7P-REN-0022', 'ESCALERA RECTA INTERNA D-7 CON PASAMANOS(STIN7)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('156ERT1M-REN-0023', 'ESCALERA RECTA PARA TEMPLETE DE 1M DE ALTURA', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('99GR-REN-0024', 'GANCHOS DE RODAPIE', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('283GR-REN-0025', 'GRAPA ROSETA', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('271LH1-REN-0026', 'LARGUERO HORIZONTAL 1.15m.', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('218LH10-REN-0027', 'LARGUERO HORIZONTAL 10´(3.05M)(RH100)', 'ALMACÉN', 117, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('243LH2-REN-0028', 'LARGUERO HORIZONTAL 2´(61cm)(RH20)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('242LH3-REN-0029', 'LARGUERO HORIZONTAL 3´(91CM)(RH30)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('244LH4-REN-0030', 'LARGUERO HORIZONTAL 4´ (1.21m)(RH40)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('180LH5-REN-0031', 'LARGUERO HORIZONTAL 5´(1.52M)(RH50)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('179LH7-REN-0032', 'LARGUERO HORIZONTAL 7´(2.13M)(RH70)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('231LHR10-REN-0033', 'LARGUERO HORIZONTAL REFORZADO 10´(HR100)', 'ALMACÉN', 8, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('223LHR7-REN-0034', 'LARGUERO HORIZONTAL REFORZADO 7´(HR70)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('246LM2P-REN-0035', 'LARGUERO PARA MENSULA 2 PLATAFORMAS(RH590)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('198LM3P-REN-0036', 'LARGUERO PARA MENSULA 3 PLATAFORMAS(RH831)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('116M100-REN-0037', 'MARCO 100', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('114M150-REN-0038', 'MARCO 150', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('115M200-REN-0039', 'MARCO 200', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('226M2P-REN-0040', 'MENSULA PARA 2 PLATAFORMAS(RM2P)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('197M3P-REN-0041', 'MENSULA PARA 3 PLATAFORMAS(RM3P)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('196PEEA-REN-0042', 'PLATAFORMA CON ESCOTILLA Y ESCALERA DE ALUMINIO(RPEA7)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('187PA10BP-REN-0043', 'PLATAFORMA DE ACERO 10´ BAJO PERFIL(DEP100)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('217PA7BP-REN-0044', 'PLATAFORMA DE ACERO 7´ BAJO PERFIL(DEP70)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('152PAAD-REN-0045', 'PLATAFORMA DE ACERO ANTIDERRAPANTE DRENANTE', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('208PAE-REN-0046', 'PLATAFORMA DE ACERO CON ESCOTILLA', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('195PA7X13CMPA-REN-0047', 'PLATAFORMA DE AJUSTE 7´X13 CM PERFIL ALTO (SSP7X13)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('278PA10-REN-0048', 'PLATAFORMA DE ALUMINIO 10´', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('277PA7-REN-0049', 'PLATAFORMA DE ALUMINIO 7´', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('202PM45CM-REN-0050', 'PLATAFORMA DE MADERA 45CM', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('119PM48CM-REN-0051', 'PLATAFORMA DE MADERA 48CM', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('189PM10PA-REN-0052', 'PLATAFORMA METALICA 10´ PERFIL ALTO (SSP100)', 'ALMACÉN', 25, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('124PM3PA-REN-0053', 'PLATAFORMA METALICA 3´ PERFIL ALTO (SSP30)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('249PM5PA-REN-0054', 'PLATAFORMA METALICA 5´ PERFIL ALTO(SSP50)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('248PM7PA-REN-0055', 'PLATAFORMA METALICA 7´ PERFIL ALTO(SSP70)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('108PBS-REN-0056', 'POSTE PARA BARANDAL DE SEGURIDAD', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('270PVE1-REN-0057', 'POSTE VERTICAL CON ESPIGA 1.5M (RV411)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('193PVE1M-REN-0058', 'POSTE VERTICAL CON ESPIGA 1M(RV33)', 'ALMACÉN', 17, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('213PVE2M-REN-0059', 'POSTE VERTICAL CON ESPIGA 2M(RV66)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('178PVE3M-REN-0060', 'POSTE VERTICAL CON ESPIGA 3M(RV910)', 'ALMACÉN', 39, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('276PS-REN-0061', 'PUERTA DE SEGURIDAD (RCW)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('120RA10-REN-0062', 'RODAJA ANDAMIO 10"', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('190RA12-REN-0063', 'RODAJA ANDAMIO 12" (RW12X3)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('139R8FD-REN-0064', 'RODAJA DE 8´ FRENO DOBLE', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('121R8NHTT-REN-0065', 'RODAJA DE 8´ NACIONAL HULE TIPO TRACTOR', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('186RPR8-REN-0066', 'RODAJA DE POLIURETANO ROJO 8" (RW8X2)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('272RPR8X8TAS-REN-0067', 'RODAJA DE POLIURETANO ROJO 8"X2" CON TORNILLO DE AJUSTE SOLIDO', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('299RAP-REN-0068', 'RODAJA PARA ANDAMIO PEGABLE (RAP)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('170R1M5P-REN-0069', 'RODAPIE 1.20M PARA 5 PLATAFORMAS (USTB5P)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('221R10-REN-0070', 'RODAPIE 10´(USTB100)', 'ALMACÉN', 11, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('207R5-REN-0071', 'RODAPIE 5´(USTB50)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('167R50CM2P-REN-0072', 'RODAPIE 50CM PARA 2 PLATAFORMAS (USTB2P)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('206R7-REN-0073', 'RODAPIE 7´(USTB70)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('16672CM3P-REN-0074', 'RODAPIE 72CM PARA 3 PLATAFORMAS (USTB3P)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('238R80CM-REN-0075', 'RODAPIE 80CM (USTB80)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('399R60CM-REN-0076', 'RODAPIE DE 60CM (RDP60)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('183RB-REN-0077', 'ROSETA BASE (RBL)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('185SEM-REN-0078', 'SEGURO ESCALERA MARINA(17W)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('143T1X1-REN-0079', 'TARIMA 1.2 X 1.25', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('204TABH-REN-0080', 'TORNILLO DE AJUSTE CON BASE HUECO (CSJB610)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('123TABS-REN-0081', 'TORNILLO DE AJUSTE CON BASE SOLIDO (BPLJBC)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('153TAT-REN-0082', 'TORNILLO DE AJUSTE CON TUBO (BPLEC)', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('133TBS1M-REN-0083', 'TUBO BARANDAL DE SEGURIDAD 1.57M', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('132TBS2M-REN-0084', 'TUBO BARANDAL DE SEGURIDAD 2.19M', 'ALMACÉN', NULL, NULL);
INSERT INTO inventario_renta (codigo_barras, descripcion, localizacion, stock, no_rack) VALUES ('131TP-REN-0085', 'TUBO PASAMANOS', 'ALMACÉN', NULL, NULL);

-- Índices útiles
CREATE INDEX IF NOT EXISTS idx_inventario_venta_codigo ON inventario_venta (codigo_barras);
CREATE INDEX IF NOT EXISTS idx_inventario_renta_codigo ON inventario_renta (codigo_barras);

-- Insertar usuarios de prueba (solo si no existen)
INSERT INTO usuarios (username, password, nombre_completo, email, rol) VALUES 
('admin', '12345', 'Administrador del Sistema', 'admin@andamiostorres.com', 'admin'),
('operario1', '12345', 'Juan Pérez', 'juan.perez@andamiostorres.com', 'operario'),
('supervisor1', '12345', 'María García', 'maria.garcia@andamiostorres.com', 'supervisor')
ON CONFLICT (username) DO NOTHING;

COMMIT;

-- Fin del script