-- 002_fix_admin_productos.sql
-- Alinear esquema con backend: agregar columna categoria a inventarios
-- Seguro/idempotente: usa IF NOT EXISTS

BEGIN;

CREATE SCHEMA IF NOT EXISTS inventory;
SET search_path = inventory, public;

-- Agregar columna categoria (texto) si no existe, usada por endpoints /api/admin/productos
ALTER TABLE IF EXISTS inventario_venta ADD COLUMN IF NOT EXISTS categoria TEXT;
ALTER TABLE IF EXISTS inventario_renta ADD COLUMN IF NOT EXISTS categoria TEXT;

COMMIT;
