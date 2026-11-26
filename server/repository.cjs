const { randomUUID } = require('node:crypto');
const D = require('../js/domain.js');
const API = require('../js/api.js');
const fail = (message, status = 400) => Object.assign(new Error(message), { status });

function createRepository(pool, movieAPI = API) {
  async function transaction(userId, operation) {
    const db = await pool.connect();
    try {
      await db.query('BEGIN');
      await db.query('SELECT id FROM club.socios WHERE id=$1 FOR UPDATE', [userId]);
      const result = await operation(db);
      const state = await getState(userId, db);
      await db.query('COMMIT');
      return { result, state };
    } catch (error) {
      await db.query('ROLLBACK');
      throw error;
    } finally { db.release(); }
  }
  async function getState(userId, db = pool) {
    const cart = await db.query('SELECT m.metadatos AS movie, c.dias AS days FROM club.carrito c JOIN club.peliculas m ON m.id=c.pelicula_id WHERE c.socio_id=$1 ORDER BY c.fecha_creacion, c.pelicula_id', [userId]);
    const favorites = await db.query('SELECT m.metadatos AS movie FROM club.favoritos f JOIN club.peliculas m ON m.id=f.pelicula_id WHERE f.socio_id=$1 ORDER BY f.fecha_creacion, f.pelicula_id', [userId]);
    const rentals = await db.query(`SELECT r.id, m.metadatos AS movie, r.dias AS days, r.total_centavos AS "totalCents", to_char(r.fecha_inicio,'YYYY-MM-DD') AS "startDate", to_char(r.fecha_vencimiento,'YYYY-MM-DD') AS "dueDate", to_char(r.fecha_devolucion,'YYYY-MM-DD') AS "returnedDate", r.multa_centavos AS "lateFeeCents" FROM club.alquileres r JOIN club.peliculas m ON m.id=r.pelicula_id WHERE r.socio_id=$1 ORDER BY r.fecha_creacion DESC`, [userId]);
    return { version: 1, cart: cart.rows, favorites: favorites.rows.map(row => row.movie), rentals: rentals.rows };
  }
  async function ensureMovie(id) {
    if (typeof id !== 'string' || !/^tt\d{7,10}$/.test(id)) throw fail('Película no válida.');
    const existing = await pool.query('SELECT id FROM club.peliculas WHERE id=$1', [id]);
    if (existing.rowCount) return;
    let movie;
    try { movie = D.validateMovie(await movieAPI.getMovie(id)); }
    catch { throw fail('No pudimos verificar esta película. Intenta de nuevo.', 502); }
    await pool.query('INSERT INTO club.peliculas(id,titulo,metadatos) VALUES($1,$2,$3) ON CONFLICT(id) DO NOTHING', [id, movie.title, JSON.stringify(movie)]);
  }
  async function mutate(userId, action, body) {
    const movieId = body.id;
    if (['addToCart', 'toggleFavorite'].includes(action)) await ensureMovie(movieId);
    return transaction(userId, async db => {
      if (action === 'addToCart' || action === 'updateDays') {
        let days;
        try { days = D.normalizeDays(body.days); } catch (error) { throw fail(error.message); }
        const active = await db.query('SELECT id FROM club.alquileres WHERE socio_id=$1 AND pelicula_id=$2 AND fecha_devolucion IS NULL', [userId, movieId]);
        if (active.rowCount) throw fail('Ya tienes un alquiler activo de esta película.', 409);
        if (action === 'addToCart') await db.query('INSERT INTO club.carrito(socio_id,pelicula_id,dias) VALUES($1,$2,$3) ON CONFLICT(socio_id,pelicula_id) DO UPDATE SET dias=EXCLUDED.dias', [userId,movieId,days]);
        else await db.query('UPDATE club.carrito SET dias=$3 WHERE socio_id=$1 AND pelicula_id=$2', [userId,movieId,days]);
      } else if (action === 'removeFromCart') {
        await db.query('DELETE FROM club.carrito WHERE socio_id=$1 AND pelicula_id=$2', [userId,movieId]);
      } else if (action === 'clearCart') {
        await db.query('DELETE FROM club.carrito WHERE socio_id=$1', [userId]);
      } else if (action === 'toggleFavorite') {
        const removed = await db.query('DELETE FROM club.favoritos WHERE socio_id=$1 AND pelicula_id=$2 RETURNING pelicula_id', [userId,movieId]);
        if (!removed.rowCount) await db.query('INSERT INTO club.favoritos(socio_id,pelicula_id) VALUES($1,$2)', [userId,movieId]);
      } else if (action === 'checkout') {
        const cart = await db.query('SELECT c.pelicula_id AS movie_id,c.dias AS days,m.ejemplares AS copies,m.titulo AS title FROM club.carrito c JOIN club.peliculas m ON m.id=c.pelicula_id WHERE c.socio_id=$1 ORDER BY m.id FOR UPDATE OF m', [userId]);
        if (!cart.rowCount) throw fail('Tu carrito está vacío.', 409);
        const today = D.dateKey();
        const ids = [];
        for (const item of cart.rows) {
          const active = await db.query('SELECT socio_id AS user_id FROM club.alquileres WHERE pelicula_id=$1 AND fecha_devolucion IS NULL', [item.movie_id]);
          if (active.rows.some(row => row.user_id === userId)) throw fail('Ya tienes un alquiler activo de ' + item.title + '.', 409);
          if (active.rowCount >= item.copies) throw fail('No quedan ejemplares de ' + item.title + '. Retírala del carrito para continuar.', 409);
          const id = randomUUID();
          await db.query('INSERT INTO club.alquileres(id,socio_id,pelicula_id,dias,tarifa_diaria_centavos,tarifa_mora_centavos,total_centavos,fecha_inicio,fecha_vencimiento) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)', [id,userId,item.movie_id,item.days,D.POLICY.dailyRateCents,D.POLICY.lateFeeCents,D.rentalTotal(item.days),today,D.addDays(today,item.days)]);
          ids.push(id);
        }
        await db.query('DELETE FROM club.carrito WHERE socio_id=$1', [userId]);
        return (await getState(userId, db)).rentals.filter(item => ids.includes(item.id));
      } else if (action === 'returnRental') {
        if (!/^[\da-f-]{36}$/i.test(body.id || '')) throw fail('Alquiler no válido.');
        const owned = await db.query('SELECT id FROM club.alquileres WHERE id=$1 AND socio_id=$2 FOR UPDATE', [body.id,userId]);
        if (!owned.rowCount) throw fail('Alquiler no encontrado.', 404);
        await db.query('UPDATE club.alquileres SET fecha_devolucion=$3::date, multa_centavos=greatest(0,$3::date-fecha_vencimiento)*tarifa_mora_centavos WHERE id=$1 AND socio_id=$2 AND fecha_devolucion IS NULL', [body.id,userId,D.dateKey()]);
        return (await getState(userId, db)).rentals.find(item => item.id === body.id);
      } else throw fail('Operación no disponible.', 404);
      return null;
    });
  }
  return { getState, mutate, ensureMovie };
}
module.exports = { createRepository, fail };
