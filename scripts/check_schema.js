/*
  Verifica objetos creados en el esquema inventory y reporta conteos útiles.
  Uso:
    node scripts/check_schema.js
*/
const pool = require('../db');

async function q(text, params) {
  const { rows } = await pool.query(text, params);
  return rows;
}

async function run() {
  try {
    console.log('Comprobando esquema inventory...');

    const searchPath = await q('SHOW search_path');
    console.log('search_path =', searchPath?.[0]?.search_path);

    const tables = await q(`
      SELECT tablename
      FROM pg_tables
      WHERE schemaname = 'inventory'
      ORDER BY tablename
    `);
    console.log('Tablas en inventory:', tables.map(t => t.tablename).join(', '));

    const indexes = await q(`
      SELECT indexname
      FROM pg_indexes
      WHERE schemaname = 'inventory'
        AND indexname IN (
          'ux_inventario_venta_codigo',
          'ux_inventario_renta_codigo',
          'ux_movimientos_folio'
        )
      ORDER BY indexname
    `);
    console.log('Índices detectados:', indexes.map(i => i.indexname).join(', '));

    // Conteos rápidos
    const [{ count: locs }] = await q('SELECT COUNT(*)::int AS count FROM inventory.localizaciones');
    const [{ count: racks }] = await q('SELECT COUNT(*)::int AS count FROM inventory.racks');
    console.log(`Localizaciones: ${locs}, Racks: ${racks}`);

    // Vista unificada
    try {
      const v = await q('SELECT tipo, COUNT(*)::int AS cnt FROM inventory.v_inventario_unificado GROUP BY tipo ORDER BY tipo');
      console.log('v_inventario_unificado:', v);
    } catch (e) {
      console.warn('No se pudo consultar v_inventario_unificado:', e.message);
    }

    // Verificación de tablas del modal
    const movCheck = await q(`
      SELECT EXISTS (
        SELECT 1 FROM pg_tables WHERE schemaname='inventory' AND tablename='movimientos'
      ) AS has_mov,
      EXISTS (
        SELECT 1 FROM pg_tables WHERE schemaname='inventory' AND tablename='movimiento_detalles'
      ) AS has_movd
    `);
    console.log('Tablas del modal:', movCheck[0]);

  } catch (err) {
    console.error('Error en verificación:', err);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

run();
