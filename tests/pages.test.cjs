const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { createHash } = require('node:crypto');
const { PGlite } = require('@electric-sql/pglite');
const { createPool } = require('../scripts/demo.cjs');
const { createServer } = require('../server/app.cjs');

test('Pages registra, canjea una vez, conserva roles y revoca la sesión al salir', async t => {
  const db = new PGlite();
  const pool = createPool(db);
  const pages = 'https://ejemplo.github.io';
  const api = 'https://api.example.org';
  await db.exec(readFileSync(require.resolve('../database/sakila.sql'),'utf8'));
  const server = createServer({ pool,origin:api,pagesUrl:pages+'/club/' });
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  t.after(async () => { await new Promise(resolve => server.close(resolve)); await db.close(); });
  const base = 'http://127.0.0.1:'+server.address().port+'/api/';
  const post = (path,origin,body,headers={}) => fetch(base+path,{
    method:'POST',headers:{ Origin:origin,'Content-Type':'application/json',...headers },body:JSON.stringify(body)
  });
  const credentials = { name:'Socio prueba',email:'socio@example.test',password:'UnaClaveLarga123' };
  const preflight = await fetch(base+'pages/exchange',{method:'OPTIONS',headers:{Origin:pages}});
  assert.equal(preflight.status,204);
  assert.equal(preflight.headers.get('access-control-allow-origin'),pages);
  assert.equal((await post('register',pages,credentials)).status,403);
  const login = await post('register',api,credentials);
  assert.equal(login.status,200);
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const verifier = 'a'.repeat(43);
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  const grant = await post('pages/grant',api,{challenge},{ Cookie:cookie });
  assert.equal(grant.status,200);
  const { code } = await grant.json();
  assert.equal((await post('pages/exchange',pages,{code,verifier:'b'.repeat(43)})).status,401);
  assert.equal((await post('pages/exchange','https://otro.example',{code,verifier})).status,403);
  const exchange = await post('pages/exchange',pages,{code,verifier});
  assert.equal(exchange.status,200);
  const { token } = await exchange.json();
  assert.equal((await post('pages/exchange',pages,{code,verifier})).status,401);
  const headers = { Origin:pages, Authorization:'Bearer '+token };
  assert.equal((await (await fetch(base+'session',{headers})).json()).user.role,'socio');
  assert.equal((await fetch(base+'admin/dashboard',{headers})).status,403);
  assert.equal((await post('logout',pages,{},headers)).status,200);
  assert.equal((await (await fetch(base+'session',{headers})).json()).user,null);
});
