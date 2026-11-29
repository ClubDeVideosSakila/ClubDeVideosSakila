const fs = require('node:fs');
const path = require('node:path');
const readline = require('node:readline/promises');
const { Writable } = require('node:stream');
const { Pool } = require('pg');
const { cambiarClave } = require('../server/credenciales.cjs');

async function leerClaves() {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new Error('Ejecuta el comando desde una ventana interactiva de PowerShell.');
  }
  const salidaSilenciosa = new Writable({
    write(_texto, _tipo, terminado) { terminado(); }
  });
  const terminal = readline.createInterface({
    input: process.stdin, output: salidaSilenciosa, terminal: true, historySize: 0
  });
  const cancelar = new AbortController();
  terminal.on('SIGINT', () => cancelar.abort());
  terminal.on('close', () => cancelar.abort());
  async function pedir(mensaje) {
    process.stdout.write(mensaje + ' ');
    try { return await terminal.question('', { signal: cancelar.signal }); }
    finally { process.stdout.write('\n'); }
  }
  try {
    const actual = await pedir('Contraseña actual:');
    const nueva = await pedir('Nueva contraseña (10 a 128 caracteres):');
    if (nueva.length < 10 || nueva.length > 128)
      throw new Error('La nueva contraseña debe tener entre 10 y 128 caracteres.');
    const confirmacion = await pedir('Repite la nueva contraseña:');
    if (confirmacion !== nueva) throw new Error('Las contraseñas nuevas no coinciden.');
    return { actual, nueva };
  } finally { terminal.close(); }
}

async function main() {
  const correo = (process.argv[2] || '').trim().toLowerCase();
  if (!correo) throw new Error('Uso: npm run cuenta:clave -- tu-correo@ejemplo.com');
  const env = path.resolve(__dirname, '../.env');
  if (fs.existsSync(env)) process.loadEnvFile(env);
  if (!process.env.DATABASE_URL) throw new Error('Configura DATABASE_URL en el archivo .env del proyecto.');
  const { actual, nueva } = await leerClaves();
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000 });
  try {
    const cuenta = await pool.query('SELECT id FROM club.socios WHERE correo=$1', [correo]);
    if (!cuenta.rowCount) throw new Error('Revisa el correo y la contraseña actual.');
    await cambiarClave(pool, cuenta.rows[0].id, actual, nueva);
    console.log('Contraseña actualizada. Vuelve a iniciar sesión en Sakila con tu nueva contraseña.');
  } finally { await pool.end(); }
}

if (require.main === module) main().catch(error => {
  console.error(error.name === 'AbortError' ? 'Operación cancelada.' : error.message);
  process.exitCode = 1;
});

