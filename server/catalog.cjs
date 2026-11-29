const { validateMovie, dateKey } = require('../shared/domain.mjs');
const { fail } = require('./repository.cjs');

const initialCatalog = require('../json/catalogo.json');
const validId = id => typeof id === 'string' && /^tt\d{7,10}$/.test(id);

async function seedCatalog(db) {
  await db.query(`
    INSERT INTO club.peliculas(id,titulo,metadatos)
    SELECT ficha->>'id', ficha->>'title', ficha FROM jsonb_array_elements($1::jsonb) AS ficha
    ON CONFLICT(id) DO NOTHING`, [JSON.stringify(initialCatalog)]);
}

async function getCatalog(db) {
  if (!db) return { movies: initialCatalog, availability: {} };
  const result = await db.query(`
    SELECT p.metadatos AS movie, d.disponibles AS available FROM club.peliculas p
    JOIN club.disponibilidad d ON d.id=p.id WHERE p.activa ORDER BY p.titulo,p.id`);
  return { movies: result.rows.map(row => row.movie),
    availability: Object.fromEntries(result.rows.map(row => [row.movie.id, row.available])) };
}

async function getDashboard(db) {
  const stats = await db.query(`
    SELECT (SELECT count(*)::int FROM club.socios) AS accounts,
      count(*)::int AS rentals, count(*) FILTER (WHERE fecha_devolucion IS NULL)::int AS active,
      count(fecha_devolucion)::int AS returned,
      coalesce(sum(coalesce(multa_centavos, greatest(0, $1::date-fecha_vencimiento) * tarifa_mora_centavos)), 0) AS fines
    FROM club.alquileres`, [dateKey()]);
  const movies = await db.query(`
    SELECT id,titulo AS title,ejemplares AS copies,activa AS active, metadatos AS movie, fecha_actualizacion::text AS version
    FROM club.peliculas ORDER BY activa DESC,titulo,id`);
  return { stats: { ...stats.rows[0], fines: Number(stats.rows[0].fines) }, movies: movies.rows };
}

function validateEntry(body, minimum) {
  if (!validId(body.id)) throw fail('Escribe un identificador IMDb válido, por ejemplo tt0111161.');
  if (typeof body.title !== 'string' || !body.title.trim() || body.title.length > 300)
    throw fail('El título debe tener entre 1 y 300 caracteres.');
  if (!Number.isInteger(body.copies) || body.copies < minimum || body.copies > 10000)
    throw fail('Elige entre ' + minimum + ' y 10 000 ejemplares.');
  if (body.year != null && (!Number.isInteger(body.year) || body.year < 1888 || body.year > 9999))
    throw fail('El año de estreno no es válido.');
  const movie = validateMovie(body);
  if (body.poster && !movie.poster) throw fail('El cartel necesita una dirección HTTPS válida.');
  return movie;
}

async function addMovie(db, body) {
  const movie = validateEntry(body, 1);
  const result = await db.query(`
    INSERT INTO club.peliculas(id,titulo,metadatos,ejemplares) VALUES ($1,$2,$3,$4)
    ON CONFLICT(id) DO NOTHING`, [movie.id, movie.title, JSON.stringify(movie), body.copies]);
  if (!result.rowCount) throw fail('Ese identificador ya existe. Si retiraste la película, puedes restaurarla en la lista.', 409);
}

async function updateMovie(pool, body) {
  const movie = validateEntry(body, 0);
  const { title, year, genres, poster, overview } = movie;
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    // Checkout bloquea esta misma fila antes de reservar un ejemplar.
    const locked = await db.query('SELECT fecha_actualizacion::text AS version FROM club.peliculas WHERE id=$1 FOR UPDATE', [movie.id]);
    if (!locked.rowCount) throw fail('No se encontró la película.', 404);
    if (body.version !== undefined && body.version !== locked.rows[0].version)
      throw fail('Otra persona modificó la ficha. Actualiza el inventario y vuelve a abrir Editar.', 409);
    const loans = await db.query('SELECT count(*)::int AS active FROM club.alquileres WHERE pelicula_id=$1 AND fecha_devolucion IS NULL', [movie.id]);
    if (body.copies < loans.rows[0].active) throw fail('Hay ' + loans.rows[0].active + ' ejemplares en préstamo. Revisa el total.', 409);
    await db.query(`
      UPDATE club.peliculas SET titulo=$2, metadatos=metadatos || $3::jsonb,
        ejemplares=$4, fecha_actualizacion=clock_timestamp() WHERE id=$1`,
      [movie.id, title, JSON.stringify({ title, year, genres, poster, overview }), body.copies]);
    await db.query('COMMIT');
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally { db.release(); }
}

async function setMovieActive(pool, id, active) {
  if (!validId(id)) throw fail('Película no válida.');
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const updated = await db.query('UPDATE club.peliculas SET activa=$2, fecha_actualizacion=clock_timestamp() WHERE id=$1 RETURNING id', [id, active]);
    if (!updated.rowCount) throw fail('No se encontró la película.', 404);
    if (!active) {
      await db.query('DELETE FROM club.carrito WHERE pelicula_id=$1', [id]);
      await db.query('DELETE FROM club.favoritos WHERE pelicula_id=$1', [id]);
    }
    await db.query('COMMIT');
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally { db.release(); }
}

module.exports = { seedCatalog, getCatalog, getDashboard, addMovie, updateMovie, setMovieActive };
