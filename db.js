const { Pool } = require('pg');
const config = require('./config');

// Toma la configuración desde config.js y permite override por variables de entorno
const cfg = config && config.database ? config.database : {};
const hostRaw = process.env.DB_HOST || cfg.host || 'localhost';
// En la mayoría de entornos locales, "0.0.0.0" no es un host válido como cliente.
const host = hostRaw === '0.0.0.0' ? 'localhost' : hostRaw;
const port = Number(process.env.DB_PORT || cfg.port || 5432);
const database = process.env.DB_NAME || cfg.database || 'control_inventario';
const user = process.env.DB_USER || cfg.user || 'postgres';
const password = process.env.DB_PASSWORD || cfg.password || '';

const pool = new Pool({ host, port, database, user, password });

// Asegurar que por defecto usemos el esquema "inventory" sin prefijos en las consultas
// Nota: Esto aplica para cada conexión tomada del pool
pool.on('connect', (client) => {
  client.query('SET search_path TO inventory, public').catch((err) => {
    console.error('No se pudo establecer search_path a inventory:', err.message);
  });
});

pool.on('error', (err) => {
  console.error('Error inesperado en el pool de PostgreSQL:', err);
});

console.log(`Pool de base de datos configurado -> ${host}:${port}/${database}`);

module.exports = pool;
