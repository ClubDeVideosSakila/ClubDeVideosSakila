const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { Pool } = require('pg');
const { hashPassword } = require('../server/app.cjs');

async function main() {
  const env = path.resolve(__dirname, '../.env');
  if (fs.existsSync(env)) process.loadEnvFile(env);
  const email = (process.argv[2] || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
    throw new Error('Uso: npm run admin:crear -- correo@ejemplo.com');
  if (!process.env.DATABASE_URL) throw new Error('Configura DATABASE_URL en .env y ejecuta npm run db:init.');
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000 });
  try {
    const password = crypto.randomBytes(24).toString('base64url');
    const inserted = await pool.query(`
      INSERT INTO club.socios(id,nombre,correo,hash_contrasena,rol)
      VALUES ($1,'Administración',$2,$3,'admin') ON CONFLICT(correo) DO NOTHING`,
      [crypto.randomUUID(), email, await hashPassword(password)]);
    if (!inserted.rowCount) throw new Error('Ese correo ya tiene una cuenta. Utiliza otro correo para el administrador.');
    console.log('Administrador creado. Guarda estas credenciales para entrar en Mi cuenta.');
    console.log('Correo: ' + email + '\nContraseña: ' + password);
  } finally { await pool.end(); }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
