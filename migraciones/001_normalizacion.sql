-- 001_normalizacion.sql
-- Objetivo: normalizar y fortalecer el esquema sin romper el backend actual
-- Requiere: PostgreSQL 12+

BEGIN;

-- 1) Asegurar esquema
CREATE SCHEMA IF NOT EXISTS inventory;
SET search_path = inventory, public;

-- 2) Asegurar tablas base (no destructivo)
CREATE TABLE IF NOT EXISTS inventario_venta (
    id SERIAL PRIMARY KEY,
    codigo_barras TEXT,
    descripcion TEXT,
    localizacion TEXT,
    stock NUMERIC(12,2),
    no_rack TEXT
);

CREATE TABLE IF NOT EXISTS inventario_renta (
    id SERIAL PRIMARY KEY,
    codigo_barras TEXT,
    descripcion TEXT,
    localizacion TEXT,
    stock NUMERIC(12,2),
    no_rack TEXT
);

CREATE TABLE IF NOT EXISTS usuarios (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    nombre_completo VARCHAR(100) NOT NULL,
    email VARCHAR(100),
    rol VARCHAR(20) NOT NULL CHECK (rol IN ('admin','operario','supervisor')),
    activo BOOLEAN DEFAULT TRUE,
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ultimo_acceso TIMESTAMP
);

-- 3) Historial y alertas (si no existen)
CREATE TABLE IF NOT EXISTS historial_transacciones (
    id SERIAL PRIMARY KEY,
    usuario_id INTEGER REFERENCES usuarios(id),
    codigo_barras TEXT NOT NULL,
    tipo_inventario VARCHAR(20) NOT NULL CHECK (tipo_inventario IN ('venta','renta')),
    operacion VARCHAR(20) NOT NULL CHECK (operacion IN ('entrada','salida')),
    cantidad_anterior NUMERIC(12,2),
    cantidad_nueva NUMERIC(12,2),
    cantidad_cambiada NUMERIC(12,2),
    fecha_transaccion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    observaciones TEXT
);

CREATE TABLE IF NOT EXISTS alertas_stock (
    id SERIAL PRIMARY KEY,
    codigo_barras TEXT NOT NULL,
    tipo_inventario VARCHAR(20) NOT NULL,
    stock_actual NUMERIC(12,2),
    stock_minimo NUMERIC(12,2),
    estado VARCHAR(20) DEFAULT 'activa' CHECK (estado IN ('activa','resuelta','desactivada')),
    fecha_alerta TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_resolucion TIMESTAMP
);

-- 4) Normalización ligera: catálogos (opcionales)
CREATE TABLE IF NOT EXISTS categorias (
    id SERIAL PRIMARY KEY,
    nombre TEXT UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS localizaciones (
    id SERIAL PRIMARY KEY,
    nombre TEXT UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS racks (
    id SERIAL PRIMARY KEY,
    codigo TEXT UNIQUE NOT NULL,
    localizacion_id INTEGER REFERENCES localizaciones(id)
);

-- 5) Columnas opcionales (nullable) para enlazar a catálogos sin romper frontend/backend
ALTER TABLE inventario_venta ADD COLUMN IF NOT EXISTS categoria_id INTEGER REFERENCES categorias(id);
ALTER TABLE inventario_venta ADD COLUMN IF NOT EXISTS localizacion_id INTEGER REFERENCES localizaciones(id);
ALTER TABLE inventario_venta ADD COLUMN IF NOT EXISTS rack_id INTEGER REFERENCES racks(id);

ALTER TABLE inventario_renta ADD COLUMN IF NOT EXISTS categoria_id INTEGER REFERENCES categorias(id);
ALTER TABLE inventario_renta ADD COLUMN IF NOT EXISTS localizacion_id INTEGER REFERENCES localizaciones(id);
ALTER TABLE inventario_renta ADD COLUMN IF NOT EXISTS rack_id INTEGER REFERENCES racks(id);

-- 6) Stock: forzar 0 por defecto y no negativos (sin borrar datos)
UPDATE inventario_venta SET stock = 0 WHERE stock IS NULL;
UPDATE inventario_renta SET stock = 0 WHERE stock IS NULL;

ALTER TABLE inventario_venta ALTER COLUMN stock SET DEFAULT 0;
ALTER TABLE inventario_renta ALTER COLUMN stock SET DEFAULT 0;

ALTER TABLE inventario_venta ALTER COLUMN stock SET NOT NULL;
ALTER TABLE inventario_renta ALTER COLUMN stock SET NOT NULL;

-- Agregar CHECK >= 0 solo si no existe
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c
    JOIN pg_class t ON c.conrelid = t.oid
    JOIN pg_namespace n ON t.relnamespace = n.oid
    WHERE c.contype = 'c' AND c.conname = 'inventario_venta_stock_no_negativo'
      AND t.relname = 'inventario_venta' AND n.nspname = 'inventory'
  ) THEN
    ALTER TABLE inventario_venta ADD CONSTRAINT inventario_venta_stock_no_negativo CHECK (stock >= 0);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c
    JOIN pg_class t ON c.conrelid = t.oid
    JOIN pg_namespace n ON t.relnamespace = n.oid
    WHERE c.contype = 'c' AND c.conname = 'inventario_renta_stock_no_negativo'
      AND t.relname = 'inventario_renta' AND n.nspname = 'inventory'
  ) THEN
    ALTER TABLE inventario_renta ADD CONSTRAINT inventario_renta_stock_no_negativo CHECK (stock >= 0);
  END IF;
END $$;

-- 6.5) Normalización y desduplicación de codigo_barras antes de índices únicos
-- 6.5.1) Normalizar espacios en blanco
UPDATE inventario_venta SET codigo_barras = TRIM(codigo_barras) WHERE codigo_barras IS NOT NULL;
UPDATE inventario_renta SET codigo_barras = TRIM(codigo_barras) WHERE codigo_barras IS NOT NULL;

-- 6.5.2) Consolidar duplicados en inventario_venta (mismo lower(TRIM(codigo_barras)))
WITH d AS (
  SELECT LOWER(TRIM(codigo_barras)) AS code,
         MIN(id) AS keep_id,
         SUM(stock) AS total_stock,
         COUNT(*) AS cnt
  FROM inventario_venta
  WHERE codigo_barras IS NOT NULL AND TRIM(codigo_barras) <> ''
  GROUP BY LOWER(TRIM(codigo_barras))
  HAVING COUNT(*) > 1
), upd AS (
  UPDATE inventario_venta v
  SET stock = d.total_stock
  FROM d
  WHERE v.id = d.keep_id
  RETURNING v.id
)
DELETE FROM inventario_venta v
USING d
WHERE v.codigo_barras IS NOT NULL
  AND LOWER(TRIM(v.codigo_barras)) = d.code
  AND v.id <> d.keep_id;

-- 6.5.3) Consolidar duplicados en inventario_renta
WITH d AS (
  SELECT LOWER(TRIM(codigo_barras)) AS code,
         MIN(id) AS keep_id,
         SUM(stock) AS total_stock,
         COUNT(*) AS cnt
  FROM inventario_renta
  WHERE codigo_barras IS NOT NULL AND TRIM(codigo_barras) <> ''
  GROUP BY LOWER(TRIM(codigo_barras))
  HAVING COUNT(*) > 1
), upd AS (
  UPDATE inventario_renta r
  SET stock = d.total_stock
  FROM d
  WHERE r.id = d.keep_id
  RETURNING r.id
)
DELETE FROM inventario_renta r
USING d
WHERE r.codigo_barras IS NOT NULL
  AND LOWER(TRIM(r.codigo_barras)) = d.code
  AND r.id <> d.keep_id;

-- 7) Unicidad y performance por codigo_barras
CREATE UNIQUE INDEX IF NOT EXISTS ux_inventario_venta_codigo ON inventario_venta ((lower(codigo_barras)));
CREATE UNIQUE INDEX IF NOT EXISTS ux_inventario_renta_codigo ON inventario_renta ((lower(codigo_barras)));

CREATE INDEX IF NOT EXISTS ix_historial_codigo ON historial_transacciones (codigo_barras);
CREATE INDEX IF NOT EXISTS ix_historial_tipo_fecha ON historial_transacciones (tipo_inventario, fecha_transaccion DESC);
CREATE INDEX IF NOT EXISTS ix_historial_usuario ON historial_transacciones (usuario_id);

CREATE INDEX IF NOT EXISTS ix_alertas_codigo_tipo ON alertas_stock (codigo_barras, tipo_inventario) WHERE estado = 'activa';

-- 8) Vista de inventario unificado para futuras consultas/analytics (no usada por backend actual)
CREATE OR REPLACE VIEW v_inventario_unificado AS
SELECT 
  'venta'::text AS tipo,
  v.id,
  v.codigo_barras,
  v.descripcion,
  v.localizacion,
  v.stock,
  v.no_rack,
  v.categoria_id,
  v.localizacion_id,
  v.rack_id
FROM inventario_venta v
UNION ALL
SELECT 
  'renta'::text AS tipo,
  r.id,
  r.codigo_barras,
  r.descripcion,
  r.localizacion,
  r.stock,
  r.no_rack,
  r.categoria_id,
  r.localizacion_id,
  r.rack_id
FROM inventario_renta r;

-- 9) Seguridad adicional: normalizar username a unique (ya está) e índice a email si se usa
CREATE INDEX IF NOT EXISTS ix_usuarios_email ON usuarios (lower(email));

-- 10) Tablas para el modal "Registrar entradas y salidas" (aditivas)
CREATE TABLE IF NOT EXISTS movimientos (
    id SERIAL PRIMARY KEY,
    folio TEXT,
    tipo_inventario VARCHAR(20) NOT NULL CHECK (tipo_inventario IN ('venta','renta')),
    tipo_movimiento VARCHAR(20) NOT NULL CHECK (tipo_movimiento IN ('entrada','salida','ajuste')),
    usuario_id INTEGER REFERENCES usuarios(id),
    fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    origen TEXT,
    destino TEXT,
    cliente_proyecto TEXT,
    observaciones TEXT
);

-- Evitar folios duplicados si se usan
CREATE UNIQUE INDEX IF NOT EXISTS ux_movimientos_folio ON movimientos (folio) WHERE folio IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_movimientos_tipo_fecha ON movimientos (tipo_inventario, tipo_movimiento, fecha DESC);
CREATE INDEX IF NOT EXISTS ix_movimientos_usuario ON movimientos (usuario_id);

CREATE TABLE IF NOT EXISTS movimiento_detalles (
    id SERIAL PRIMARY KEY,
    movimiento_id INTEGER NOT NULL REFERENCES movimientos(id) ON DELETE CASCADE,
    codigo_barras TEXT NOT NULL,
    cantidad NUMERIC(12,2) NOT NULL CHECK (cantidad > 0),
    stock_anterior NUMERIC(12,2),
    stock_nuevo NUMERIC(12,2)
);

CREATE INDEX IF NOT EXISTS ix_movd_movimiento ON movimiento_detalles (movimiento_id);
CREATE INDEX IF NOT EXISTS ix_movd_codigo ON movimiento_detalles (codigo_barras);

-- 10) Seeds y backfill (idempotentes) para catálogos y FKs

-- 10.1) Poblar localizaciones desde inventarios existentes
INSERT INTO localizaciones (nombre)
SELECT DISTINCT TRIM(v.localizacion)
FROM inventario_venta v
WHERE v.localizacion IS NOT NULL AND TRIM(v.localizacion) <> ''
ON CONFLICT (nombre) DO NOTHING;

INSERT INTO localizaciones (nombre)
SELECT DISTINCT TRIM(r.localizacion)
FROM inventario_renta r
WHERE r.localizacion IS NOT NULL AND TRIM(r.localizacion) <> ''
ON CONFLICT (nombre) DO NOTHING;

-- 10.2) Backfill de localizacion_id en inventarios
UPDATE inventario_venta v
SET localizacion_id = l.id
FROM localizaciones l
WHERE v.localizacion_id IS NULL
  AND v.localizacion IS NOT NULL
  AND TRIM(v.localizacion) <> ''
  AND l.nombre = TRIM(v.localizacion);

UPDATE inventario_renta r
SET localizacion_id = l.id
FROM localizaciones l
WHERE r.localizacion_id IS NULL
  AND r.localizacion IS NOT NULL
  AND TRIM(r.localizacion) <> ''
  AND l.nombre = TRIM(r.localizacion);

-- 10.3) Poblar racks (parejas distintas de no_rack + localizacion)
-- Nota: muchos registros tienen no_rack NULL; se ignoran
INSERT INTO racks (codigo, localizacion_id)
SELECT DISTINCT TRIM(src.no_rack) AS codigo, l.id AS localizacion_id
FROM (
  SELECT no_rack, localizacion FROM inventario_venta
  UNION ALL
  SELECT no_rack, localizacion FROM inventario_renta
) src
JOIN localizaciones l ON l.nombre = TRIM(src.localizacion)
WHERE src.no_rack IS NOT NULL AND TRIM(src.no_rack) <> ''
ON CONFLICT (codigo) DO NOTHING;

-- 10.4) Backfill de rack_id en inventarios (coincidencia por código y localizacion)
UPDATE inventario_venta v
SET rack_id = rk.id
FROM racks rk
WHERE v.rack_id IS NULL
  AND v.no_rack IS NOT NULL AND TRIM(v.no_rack) <> ''
  AND rk.codigo = TRIM(v.no_rack)
  AND (v.localizacion_id IS NULL OR rk.localizacion_id = v.localizacion_id);

UPDATE inventario_renta r
SET rack_id = rk.id
FROM racks rk
WHERE r.rack_id IS NULL
  AND r.no_rack IS NOT NULL AND TRIM(r.no_rack) <> ''
  AND rk.codigo = TRIM(r.no_rack)
  AND (r.localizacion_id IS NULL OR rk.localizacion_id = r.localizacion_id);

COMMIT;
