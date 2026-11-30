// Servidor principal con Node.js nativo (node:http): sirve dist/ y expone la API REST.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
// Gestión de credenciales, hashing y cambio de contraseña.
const { cambiarClave, hashPassword, verifyPassword } = require('./credenciales.cjs');
// Acceso a los datos del socio y ejecución de sus operaciones de dominio.
const { createRepository, fail } = require('./repository.cjs');
// Consultas y cambios del catálogo, incluidos los datos del panel administrativo.
const { getCatalog, getDashboard, addMovie, updateMovie, setMovieActive } = require('./catalog.cjs');
const pagesAccess = require('./pages.cjs');
const digest = value => crypto.createHash('sha256').update(value).digest('hex');
const root = path.resolve(__dirname, '../dist');
const types = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.svg':'image/svg+xml', '.png':'image/png', '.webp':'image/webp' };

// Acepta solo JSON, limita el cuerpo a 16 KB y rechaza datos mal formados o que no sean objetos.
async function readBody(request) {
  if (!request.headers['content-type']?.startsWith('application/json')) throw fail('Envía datos JSON.', 415);
  let body = '';
  for await (const chunk of request) {
    body += chunk;
    if (Buffer.byteLength(body) > 16384) throw fail('Solicitud demasiado grande.', 413);
  }
  try {
    const data = JSON.parse(body);
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error();
    return data;
  } catch { throw fail('JSON no válido.'); }
}
// Crea el servidor con un pool PostgreSQL o PGlite en memoria para la demo; sin pool, las cuentas no están disponibles.
function createServer({ pool = null, origin = 'http://127.0.0.1:8765', secure = false, demo = false, pagesUrl = '', movieAPI = require('../shared/cinemeta.mjs') } = {}) {
  const pages = pagesAccess.createPages(pagesUrl);
  const fromPages = req => Boolean(pages && req.headers.origin === pages.origin);
  const repo = pool ? createRepository(pool) : null;
  // Limita solicitudes por dirección IP, con ventanas y umbrales distintos para autenticación y API.
  const attempts = new Map();
  const cookieName = demo ? 'sakila_demo_session' : 'sakila_session';
  const tokenPattern = new RegExp('(?:^|;\\s*)' + cookieName + '=([a-f0-9]{64})(?:;|$)');
  const tokenFrom = request => fromPages(request)
    ? /^Bearer ([a-f0-9]{64})$/.exec(request.headers.authorization || '')?.[1]
    : tokenPattern.exec(request.headers.cookie || '')?.[1];
  // Cookie de sesión HttpOnly y SameSite=Strict; Secure se activa según la configuración del servidor.
  const cookie = token => `${cookieName}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${token ? 604800 : 0}${secure ? '; Secure' : ''}`;
  function send(res, status, data) {
    res.writeHead(status, { 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store' });
    res.end(JSON.stringify(data));
  }
  function limit(request, auth) {
    const now = Date.now();
    for (const [key,value] of attempts) if (value.until < now) attempts.delete(key);
    const key = request.socket.remoteAddress + (auth ? ':auth' : ':api');
    const entry = attempts.get(key) || { count: 0, until: now + (auth ? 900000 : 60000) };
    if (++entry.count > (auth ? 20 : 180)) throw fail('Demasiados intentos. Espera unos minutos.', 429);
    attempts.set(key, entry);
  }
  // Identifica la sesión usando el hash del token y verifica que siga vigente.
  async function session(request) {
    const token = tokenFrom(request);
    if (!token) return null;
    const result = await pool.query('SELECT u.id,u.nombre AS name,u.correo AS email,u.rol AS role FROM club.sesiones s JOIN club.socios u ON u.id=s.socio_id WHERE s.hash_token=$1 AND s.reto_pages IS NULL AND s.fecha_expiracion>now()', [digest(token)]);
    const user = result.rows[0] || null;
    if (user && request.headers['x-sakila-user'] && request.headers['x-sakila-user'] !== user.id) throw fail('La cuenta cambió en otra pestaña. Recarga antes de continuar.',409);
    return user;
  }
  return http.createServer(async (req,res) => {
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options','DENY');
    try {
      const pathname = decodeURIComponent(new URL(req.url, origin).pathname);
      if (pages && req.method === 'GET' && ['/acceso','/acceso.js'].includes(pathname)) return pagesAccess.serveAccess(pathname,res);
      if (pathname.startsWith('/api/')) {
        if (pages) res.setHeader('Vary','Origin');
        if (fromPages(req)) {
          res.setHeader('Access-Control-Allow-Origin', pages.origin);
          if (req.method === 'OPTIONS') {
            res.writeHead(204, { 'Access-Control-Allow-Methods':'GET, POST, OPTIONS', 'Access-Control-Allow-Headers':'Content-Type, Authorization, X-Sakila-User', 'Access-Control-Max-Age':'600' });
            return res.end();
          }
          if (['/api/login','/api/register','/api/account/password','/api/pages/grant'].includes(pathname))
            throw fail('Abre el formulario de acceso del club.',403);
        }
        if (pages && pathname === '/api/pages/destino' && req.method === 'GET') return send(res,200,{ url:pages.url });
        // Aplica límites, métodos permitidos y validación de origen a las rutas de la API.
        limit(req, ['/api/login','/api/register','/api/account/password'].includes(pathname));
        if (!['GET','POST'].includes(req.method)) throw fail('Método no permitido.',405);
        if (req.method === 'POST' && req.headers.origin !== origin && !fromPages(req)) throw fail('Origen de solicitud no permitido.',403);
        // Consulta el estado de sesión; el catálogo público también funciona sin cuentas configuradas.
        if (pathname === '/api/session' && req.method === 'GET') {
          if (!pool) return send(res,200,{ user:null, configured:false });
          const user = await session(req);
          await pool.query('SELECT 1 FROM club.socios LIMIT 1');
          return send(res,200,{ user, configured:true, demo, state:user ? await repo.getState(user.id) : null });
        }
        if (pathname === '/api/catalog' && req.method === 'GET') return send(res,200,await getCatalog(pool));
        if (!pool) throw fail('Configura PostgreSQL para utilizar tu cuenta. Puedes explorar en modo invitado.',503);
        // Todas las rutas administrativas requieren una sesión válida con rol de administrador.
        if (pathname.startsWith('/api/admin/')) {
          const user = await session(req);
          if (!user) throw fail('Inicia sesión para continuar.', 401);
          if (user.role !== 'admin') throw fail('Esta función requiere una cuenta de administrador.', 403);
          if (req.method === 'GET' && pathname.startsWith('/api/admin/lookup/')) {
            const id = pathname.slice('/api/admin/lookup/'.length);
            if (!/^tt\d{7,10}$/.test(id)) throw fail('Escribe un identificador IMDb válido.');
            try {
              const movie = await movieAPI.getMovie(id);
              return send(res, 200, { movie });
            } catch (error) {
              if (error.status === 404) throw fail('Cinemeta no encontró la película. Puedes completar la ficha manualmente.',404);
              throw fail('No se pudo consultar Cinemeta. Puedes completar la ficha manualmente.',502);
            }
          }
          if (pathname === '/api/admin/dashboard' && req.method === 'GET')
            return send(res, 200, await getDashboard(pool));
          if (req.method === 'POST') {
            const data = await readBody(req);
            if (pathname === '/api/admin/add') await addMovie(pool, data);
            else if (pathname === '/api/admin/update') await updateMovie(pool, data);
            else if (pathname === '/api/admin/remove') await setMovieActive(pool, data.id, false);
            else if (pathname === '/api/admin/restore') await setMovieActive(pool, data.id, true);
            else throw fail('Recurso no encontrado.', 404);
            return send(res, 200, { ok: true });
          }
          throw fail('Recurso no encontrado.', 404);
        }
        // Devuelve el estado privado del socio autenticado.
        if (pathname === '/api/state' && req.method === 'GET') {
          const user = await session(req);
          if (!user) throw fail('Inicia sesión para continuar.',401);
          return send(res,200,{ state:await repo.getState(user.id) });
        }
        if (req.method !== 'POST') throw fail('Recurso no encontrado.',404);
        const body = await readBody(req);
        if (pages && pathname === '/api/pages/grant' && req.headers.origin === origin) {
          const code = await pagesAccess.grant(pool,tokenFrom(req),body.challenge);
          res.setHeader('Set-Cookie',cookie(''));
          return send(res,200,{ code });
        }
        if (pathname === '/api/pages/exchange' && fromPages(req)) {
          const token = await pagesAccess.exchange(pool,body.code,body.verifier);
          return send(res,200,{ token });
        }
        // Registro e inicio de sesión validan credenciales y crean una sesión en una cookie HttpOnly.
        if (['/api/register','/api/login'].includes(pathname)) {
          const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
          const password = body.password;
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || typeof password !== 'string' || password.length < 10 || password.length > 128) throw fail('Usa un correo válido y una contraseña de 10 a 128 caracteres.');
          let user, verifiedHash;
          if (pathname === '/api/register') {
            const name = typeof body.name === 'string' ? body.name.trim() : '';
            if (name.length < 2 || name.length > 80) throw fail('Escribe un nombre de 2 a 80 caracteres.');
            const hash = await hashPassword(password);
            verifiedHash = hash;
            try {
              user = (await pool.query('INSERT INTO club.socios(id,nombre,correo,hash_contrasena) VALUES($1,$2,$3,$4) RETURNING id,nombre AS name,correo AS email,rol AS role', [crypto.randomUUID(),name,email,hash])).rows[0];
            } catch (e) { if (e.code === '23505') throw fail('No se pudo crear la cuenta con ese correo. Prueba iniciar sesión.',409); throw e; }
          } else {
            const row = (await pool.query('SELECT id,nombre AS name,correo AS email,rol AS role,hash_contrasena AS password_hash FROM club.socios WHERE correo=$1', [email])).rows[0];
            const valid = await verifyPassword(password, row?.password_hash || '00000000000000000000000000000000:' + '0'.repeat(128));
            if (!row || !valid) throw fail('Correo o contraseña incorrectos.',401);
            verifiedHash = row.password_hash;
            user = { id:row.id,name:row.name,email:row.email,role:row.role };
          }
          const token = crypto.randomBytes(32).toString('hex');
          await pool.query('DELETE FROM club.sesiones WHERE fecha_expiracion<=now()');
          const issued = await pool.query(`
            WITH verified AS (SELECT id FROM club.socios WHERE id=$2 AND hash_contrasena=$3 FOR SHARE)
            INSERT INTO club.sesiones(hash_token,socio_id,fecha_expiracion)
            SELECT $1,id,now()+interval '7 days' FROM verified`, [digest(token), user.id, verifiedHash]);
          if (!issued.rowCount) throw fail('Las credenciales cambiaron. Vuelve a iniciar sesión.',401);
          res.setHeader('Set-Cookie',cookie(token));
          return send(res,200,{ user, configured:true, state:await repo.getState(user.id) });
        }
        // Cierra la sesión eliminando el token del servidor y limpiando la cookie del navegador.
        if (pathname === '/api/logout') {
          await session(req);
          const token = tokenFrom(req);
          if (token) await pool.query('DELETE FROM club.sesiones WHERE hash_token=$1', [digest(token)]);
          res.setHeader('Set-Cookie',cookie(''));
          return send(res,200,{ ok:true });
        }
        // Protege el cambio de contraseña y las acciones de carrito, favoritos, alquiler y devolución.
        const user = await session(req);
        if (!user) throw fail('Tu sesión terminó. Vuelve a iniciar sesión.',401);
        if (pathname === '/api/account/password') {
          await cambiarClave(pool, user.id, body.currentPassword, body.newPassword);
          res.setHeader('Set-Cookie',cookie(''));
          return send(res,200,{ ok:true });
        }
        const match = /^\/api\/actions\/([a-zA-Z]+)$/.exec(pathname);
        if (!match) throw fail('Recurso no encontrado.',404);
        return send(res,200,await repo.mutate(user.id,match[1],body));
      }
      // Sirve únicamente archivos permitidos desde dist/, evitando rutas fuera de la carpeta compilada.
      if (!['GET','HEAD'].includes(req.method)) throw fail('Método no permitido.',405);
      const relative = pathname === '/' ? 'index.html' : pathname.slice(1);
      if (!(relative === 'index.html' || /^(css|js|assets)\/[\w./-]+$/.test(relative)) || relative.split('/').some(segment => segment.startsWith('.'))) throw fail('Archivo no encontrado.',404);
      const file = path.resolve(root,relative);
      if (!file.startsWith(root + path.sep) || !types[path.extname(file)] || !fs.existsSync(file) || !fs.statSync(file).isFile()) throw fail('Archivo no encontrado.',404);
      res.writeHead(200, { 'Content-Type':types[path.extname(file)], 'Cache-Control':'no-cache' });
      if (req.method === 'HEAD') res.end(); else fs.createReadStream(file).pipe(res);
    } catch (error) {
      // Convierte errores conocidos en respuestas HTTP y registra internamente los errores inesperados.
      const status = error.status || (['23503','23514','22P02'].includes(error.code) ? 400 : 500);
      if (status === 500) console.error('Sakila backend:',error.code || error.name);
      send(res,status,{ error:status === 500 ? 'No se pudo completar la operación. Comprueba la conexión y la configuración de PostgreSQL.' : error.message });
    }
  });
}
module.exports = { createServer, hashPassword, verifyPassword };
