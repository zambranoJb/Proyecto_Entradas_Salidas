/*
  Ejecuta un archivo SQL de migración usando el pool de PostgreSQL definido en db.js
  Uso:
    node scripts/run_migration.js [ruta_al_sql]
  Por defecto ejecuta migraciones/001_normalizacion.sql
*/

const fs = require('fs');
const path = require('path');
const pool = require('../db');

async function run() {
  const start = Date.now();
  const sqlPathArg = process.argv[2];
  const defaultPath = path.join(__dirname, '..', 'migraciones', '001_normalizacion.sql');
  const sqlPath = sqlPathArg ? path.resolve(sqlPathArg) : defaultPath;

  console.log(`Ejecutando migración SQL: ${sqlPath}`);

  if (!fs.existsSync(sqlPath)) {
    console.error(`Archivo SQL no encontrado: ${sqlPath}`);
    process.exit(1);
  }

  const sql = fs.readFileSync(sqlPath, 'utf8');

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(sql);
    await client.query('COMMIT');
    const ms = Date.now() - start;
    console.log(`Migración completada en ${ms} ms.`);
  } catch (err) {
    console.error('Error ejecutando la migración:', err.message);
    try { await client.query('ROLLBACK'); } catch (_) {}
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

run().catch((e) => {
  console.error('Fallo inesperado:', e);
  process.exit(1);
});
