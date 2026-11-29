const crypto = require('node:crypto');
const { promisify } = require('node:util');
const { fail } = require('./repository.cjs');
const scrypt = promisify(crypto.scrypt);

async function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  return salt + ':' + (await scrypt(password, salt, 64)).toString('hex');
}
async function verifyPassword(password, hash) {
  const actual = await hashPassword(password, hash.split(':')[0]);
  return Buffer.byteLength(actual) === Buffer.byteLength(hash) && crypto.timingSafeEqual(Buffer.from(actual), Buffer.from(hash));
}
async function cambiarClave(pool, socioId, actual, nueva) {
  if (typeof actual !== 'string' || actual.length > 128 || typeof nueva !== 'string' || nueva.length < 10 || nueva.length > 128)
    throw fail('Usa una contraseña nueva de 10 a 128 caracteres.', 400);
  const cuenta = (await pool.query(
    'SELECT id, hash_contrasena FROM club.socios WHERE id=$1', [socioId]
  )).rows[0];
  if (!cuenta || !await verifyPassword(actual, cuenta.hash_contrasena)) {
    throw fail('Revisa el correo y la contraseña actual.', 401);
  }
  const hash = await hashPassword(nueva);
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const result = await db.query(
      'UPDATE club.socios SET hash_contrasena=$1 WHERE id=$2 AND hash_contrasena=$3',
      [hash, cuenta.id, cuenta.hash_contrasena]
    );
    if (!result.rowCount) throw fail('La cuenta cambió durante la operación. Vuelve a intentarlo.', 409);
    await db.query('DELETE FROM club.sesiones WHERE socio_id=$1', [cuenta.id]);
    await db.query('COMMIT');
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally { db.release(); }
}

module.exports = { cambiarClave, hashPassword, verifyPassword };
