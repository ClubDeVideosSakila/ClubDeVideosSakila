const { loadEnvFile } = require('node:process');
const path = require('node:path');
const fs = require('node:fs');
const { Pool } = require('pg');
const { createServer } = require('./app.cjs');
const env = path.resolve(__dirname,'../.env');
if (fs.existsSync(env)) loadEnvFile(env);
const port = Number(process.env.PORT || 8765);
const host = process.env.HOST || '127.0.0.1';
const origin = process.env.APP_ORIGIN || `http://${host}:${port}`;
const pool = process.env.DATABASE_URL ? new Pool({ connectionString:process.env.DATABASE_URL, max:10, connectionTimeoutMillis:5000, statement_timeout:15000 }) : null;
pool?.on('error', error => console.error('PostgreSQL:',error.code || error.name));
const server = createServer({ pool,origin,pagesUrl:process.env.PAGES_URL,secure:process.env.COOKIE_SECURE === 'true' });
server.on('error',error => { console.error(error.code === 'EADDRINUSE' ? 'El puerto está ocupado. Cambia PORT y APP_ORIGIN en .env.' : error.message); process.exitCode=1; });
server.listen(port,host,() => console.log(`Sakila: ${origin}\n${pool ? 'Conexión PostgreSQL configurada.' : 'Modo invitado. Configura .env para habilitar cuentas PostgreSQL.'}`));
async function close() { server.close(); await pool?.end(); }
process.on('SIGINT',close);
process.on('SIGTERM',close);
