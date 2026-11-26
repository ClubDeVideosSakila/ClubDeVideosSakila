const fs = require('node:fs');
const path = require('node:path');
const { loadEnvFile } = require('node:process');
const { Pool } = require('pg');
const env = path.resolve(__dirname,'../.env');
if (fs.existsSync(env)) loadEnvFile(env);
if (!process.env.DATABASE_URL) throw new Error('Configura DATABASE_URL en .env primero.');
const pool = new Pool({ connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:5000 });
(async () => {
  const client = await pool.connect();
  try {
    await client.query(fs.readFileSync(path.resolve(__dirname,'../database/sakila.sql'),'utf8'));
    await client.query(fs.readFileSync(path.resolve(__dirname,'../database/asientos.sql'),'utf8'));
    console.log('Tablas, índices y vistas creados. No se borraron datos existentes.');
  } finally { client.release(); }
})().catch(error => { console.error('No se pudo inicializar PostgreSQL:',error.code || error.message); process.exitCode=1; }).finally(() => pool.end());
