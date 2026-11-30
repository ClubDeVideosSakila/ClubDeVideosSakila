const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { PGlite } = require('@electric-sql/pglite');
const { createServer, hashPassword } = require('../server/app.cjs');
const { seedCatalog } = require('../server/catalog.cjs');
const { createRepository } = require('../server/repository.cjs');

const host = '127.0.0.1';
const port = Number(process.env.SAKILA_DEMO_PORT || 8766);
const origin = 'http://' + host + ':' + port;

// PGlite tiene una conexión. Cada transacción mantiene su turno hasta release().
function createPool(engine) {
  let next = Promise.resolve();
  async function connect() {
    const previous = next;
    let release;
    next = new Promise(resolve => { release = resolve; });
    await previous;
    return { query: (sql, values) => engine.query(sql, values), release };
  }
  return {
    connect,
    async query(sql, values) {
      const client = await connect();
      try { return await client.query(sql, values); }
      finally { client.release(); }
    }
  };
}

async function start() {
  const engine = new PGlite();
  try {
    await engine.exec(fs.readFileSync(path.join(__dirname, '../database/sakila.sql'), 'utf8'));
    const pool = createPool(engine);
    await seedCatalog(pool);
    const memberId = randomUUID();
    for (const [id, name, email, role] of [
      [randomUUID(), 'Administrador demo', 'admin@sakila.test', 'admin'],
      [memberId, 'Socio demo', 'socio@sakila.test', 'socio']
    ]) {
      await pool.query('INSERT INTO club.socios(id,nombre,correo,rol,hash_contrasena) VALUES($1,$2,$3,$4,$5)',
        [id, name, email, role, await hashPassword('SakilaDemo123')]);
    }
    const repo = createRepository(pool);
    await repo.mutate(memberId, 'addToCart', { id: 'tt0133093', days: 2 });
    await repo.mutate(memberId, 'addToCart', { id: 'tt0816692', days: 3 });
    const reservation = await repo.mutate(memberId, 'checkout', {});
    await repo.mutate(memberId, 'returnRental', { id: reservation.result[0].id });
    const server = createServer({ pool, origin, demo: true });
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(port, host, resolve);
    });
    console.log('Sakila demo disponible en ' + origin + '/#/cuenta');
    console.log('Elige "Probar como administrador" o "Probar como socio".');
    console.log('Ctrl+C cierra la demo. Las cuentas y los alquileres de prueba se reinician al volver a abrirla.');
    for (const signal of ['SIGINT', 'SIGTERM']) {
      process.once(signal, () => server.close(() => engine.close()));
    }
  } catch (error) { await engine.close(); throw error; }
}
module.exports = { createPool };
if (require.main === module) start().catch(error => {
  console.error(error.code === 'EADDRINUSE' ? 'Ese puerto ya está ocupado. Si la demo está abierta, entra en ' + origin + '/#/cuenta' : error.message);
  process.exitCode = 1;
});
