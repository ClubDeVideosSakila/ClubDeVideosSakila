const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { fail } = require('./repository.cjs');

const hash = text => crypto.createHash('sha256').update(text).digest('hex');

function createPages(value) {
  if (!value) return null;
  const url = new URL(value);
  if (url.username || url.password || url.search || url.hash ||
      (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost','127.0.0.1'].includes(url.hostname)))) {
    throw new Error('PAGES_URL debe ser la URL HTTPS completa del sitio.');
  }
  if (!url.pathname.endsWith('/')) url.pathname += '/';
  return { url: url.href, origin: url.origin };
}

function serveAccess(pathname, res) {
  const script = pathname === '/acceso.js';
  res.writeHead(200, {
    'Content-Type': script ? 'text/javascript; charset=utf-8' : 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
  });
  res.end(fs.readFileSync(path.join(__dirname, script ? 'acceso.js' : 'acceso.html')));
}

async function grant(pool, cookieToken, challenge) {
  if (!/^[\w-]{43}$/.test(challenge || '') || !cookieToken) throw fail('Solicitud de acceso inválida.',400);
  const code = crypto.randomBytes(32).toString('hex');
  const result = await pool.query(
    `UPDATE club.sesiones SET hash_token=$1,reto_pages=$2,fecha_expiracion=now()+interval '2 minutes'
     WHERE hash_token=$3 AND reto_pages IS NULL AND fecha_expiracion>now()`,
    [hash(code),challenge,hash(cookieToken)]);
  if (!result.rowCount) throw fail('Inicia sesión de nuevo.',401);
  return code;
}

async function exchange(pool, code, verifier) {
  if (!/^[a-f0-9]{64}$/.test(code || '') || !/^[\w-]{43,128}$/.test(verifier || '')) throw fail('Código de acceso inválido.',400);
  const token = crypto.randomBytes(32).toString('hex');
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
  const result = await pool.query(
    `UPDATE club.sesiones SET hash_token=$1,reto_pages=NULL,fecha_expiracion=now()+interval '7 days'
     WHERE hash_token=$2 AND reto_pages=$3 AND fecha_expiracion>now()`,
    [hash(token),hash(code),challenge]);
  if (!result.rowCount) throw fail('El acceso caducó o ya se utilizó. Inicia sesión otra vez.',401);
  return token;
}

module.exports = { createPages, serveAccess, grant, exchange };
