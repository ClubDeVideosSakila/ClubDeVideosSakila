const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID, randomInt } = require('node:crypto');
const { Pool } = require('pg');
const { createServer, hashPassword, verifyPassword } = require('../server/app.cjs');
const D = require('../js/domain.js');

test('contraseñas con sal y verificación segura', async () => {
  const hash = await hashPassword('una-frase-muy-segura');
  assert.notEqual(hash, await hashPassword('una-frase-muy-segura'));
  assert.equal(await verifyPassword('una-frase-muy-segura',hash),true);
  assert.equal(await verifyPassword('incorrecta',hash),false);
});

test('PostgreSQL real: cuentas, aislamiento, existencias, transacciones y devoluciones', { skip: !process.env.TEST_DATABASE_URL }, async t => {
  const url = new URL(process.env.TEST_DATABASE_URL);
  assert.match(url.pathname, /_test$/, 'Utiliza exclusivamente una base terminada en _test');
  const pool = new Pool({ connectionString:url.href });
  t.after(() => pool.end());
  const schema = fs.readFileSync(path.join(__dirname,'../database/sakila.sql'),'utf8');
  await pool.query(schema);
  await pool.query(schema);
  const movie = { id:'tt'+randomInt(100000000,900000000),title:'Test movie',originalTitle:'Test movie',year:1994,runtime:142,genres:['Drama'],certification:'Sin clasificación',overview:'Sinopsis.',cast:['Actor'],poster:'',language:'No disponible',trailer:null };
  const server = createServer({ pool,origin:'http://sakila.test',movieAPI:{ async getMovie(id) { return { ...movie,id }; } } });
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
  const base = `http://127.0.0.1:${server.address().port}`;
  async function request(route, body, cookie = '', origin = 'http://sakila.test') {
    const res = await fetch(base + '/api/' + route,{ method:body === undefined ? 'GET' : 'POST',headers:{ 'Content-Type':'application/json',Origin:origin,Cookie:cookie },body:body === undefined ? undefined : JSON.stringify(body) });
    return { status:res.status,body:await res.json(),cookie:res.headers.get('set-cookie')?.split(';')[0],headers:res.headers };
  }
  const email = randomUUID() + '@test.example';
  const password = 'clave-de-prueba-123';
  let a,b;
  await t.test('registro, login y cookie HttpOnly; no se exponen hashes',async () => {
    a = await request('register',{ name:'Socio Uno',email,password });
    b = await request('register',{ name:'Socio Dos',email:randomUUID()+'@test.example',password });
    assert.equal(a.status,200); assert.equal(b.status,200);
    assert.match(a.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/);
    assert.equal(a.body.user.password_hash,undefined);
    assert.equal((await request('login',{ email,password:'incorrecta-123' })).status,401);
    const login = await request('login',{ email,password });
    assert.equal(login.body.user.id,a.body.user.id);
    assert.equal((await request('session',undefined,a.cookie)).body.user.id,a.body.user.id);
  });
  await t.test('rechaza solicitudes sin sesión, de otro origen y archivos privados',async () => {
    assert.equal((await request('actions/checkout',{})).status,401);
    assert.equal((await request('actions/checkout',{},a.cookie,'https://otro.example')).status,403);
    for (const file of ['.env','server/app.cjs','database/sakila.sql','package.json']) assert.equal((await fetch(base+'/'+file)).status,404);
  });
  await t.test('carrito y favoritos aislados, días validados y metadatos del servidor',async () => {
    const result = await request('actions/addToCart',{ id:movie.id,days:3,totalCents:1,movie:{ title:'Manipulado' } },a.cookie);
    assert.equal(result.status,200);
    assert.equal(result.body.state.cart[0].movie.title,movie.title);
    assert.equal((await request('actions/updateDays',{ id:movie.id,days:0 },a.cookie)).status,400);
    await request('actions/toggleFavorite',{ id:movie.id },a.cookie);
    assert.equal((await request('state',undefined,b.cookie)).body.state.cart.length,0);
    assert.equal((await request('state',undefined,b.cookie)).body.state.favorites.length,0);
    const mismatched = await fetch(base+'/api/actions/clearCart',{ method:'POST',headers:{ 'Content-Type':'application/json',Origin:'http://sakila.test',Cookie:a.cookie,'X-Sakila-User':b.body.user.id },body:'{}' });
    assert.equal(mismatched.status,409);
    const catalog = await request('catalog');
    assert.equal(catalog.status,200);
    assert.ok(catalog.body.movies.length >= 24);
    assert.equal(catalog.body.availability[movie.id],5);
  });
  let rental;
  await t.test('dos socios compiten por una copia: solo una reserva se confirma',async () => {
    await pool.query('UPDATE club.peliculas SET ejemplares=1 WHERE id=$1',[movie.id]);
    await request('actions/addToCart',{ id:movie.id,days:2 },b.cookie);
    const results = await Promise.all([request('actions/checkout',{},a.cookie),request('actions/checkout',{},b.cookie)]);
    assert.deepEqual(results.map(x=>x.status).sort(),[200,409]);
    const winner = results.findIndex(x=>x.status===200);
    if (winner === 1) [a,b] = [b,a];
    rental = results[winner].body.result[0];
    assert.equal(rental.totalCents,D.rentalTotal(rental.days));
    assert.equal((await request('state',undefined,b.cookie)).body.state.cart.length,1);
    assert.equal((await pool.query('SELECT disponibles AS available FROM club.disponibilidad WHERE id=$1',[movie.id])).rows[0].available,0);
    assert.equal((await request('actions/checkout',{},a.cookie)).status,409);
  });
  await t.test('devolución propia, multa calculada y devolución repetida idempotente',async () => {
    assert.equal((await request('actions/returnRental',{ id:rental.id },b.cookie)).status,404);
    const today = D.dateKey();
    await pool.query('UPDATE club.alquileres SET fecha_inicio=$2,fecha_vencimiento=$3 WHERE id=$1',[rental.id,D.addDays(today,-rental.days-3),D.addDays(today,-3)]);
    const first = await request('actions/returnRental',{ id:rental.id,lateFeeCents:0 },a.cookie);
    assert.equal(first.status,200); assert.equal(first.body.result.lateFeeCents,1500);
    const again = await request('actions/returnRental',{ id:rental.id },a.cookie);
    assert.deepEqual(first.body.result,again.body.result);
    assert.equal((await pool.query('SELECT disponibles AS available FROM club.disponibilidad WHERE id=$1',[movie.id])).rows[0].available,1);
  });
  await t.test('reserva de varias películas revierte completa si una se agotó',async () => {
    const other = 'tt'+randomInt(100000000,900000000);
    await request('actions/addToCart',{ id:other,days:2 },b.cookie);
    await pool.query('UPDATE club.peliculas SET ejemplares=0 WHERE id=$1',[other]);
    const response = await request('actions/checkout',{},b.cookie);
    assert.equal(response.status,409);
    const state = (await request('state',undefined,b.cookie)).body.state;
    assert.equal(state.cart.length,2); assert.equal(state.rentals.length,0);
  });
  await t.test('logout revoca la sesión en el servidor',async () => {
    assert.equal((await request('logout',{},a.cookie)).status,200);
    assert.equal((await request('state',undefined,a.cookie)).status,401);
  });
  await t.test('Vue y adaptador remoto completan registro, reserva, devolución y cierre de sesión',async () => {
    const { JSDOM, VirtualConsole } = require('jsdom');
    const errors = [];
    const vc = new VirtualConsole();
    vc.on('error',(...args) => errors.push(args.join(' ')));
    const dom = new JSDOM(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),{ url:base+'/index.html#/cuenta',runScripts:'outside-only',virtualConsole:vc });
    const w = dom.window;
    let cookie = '';
    w.structuredClone = structuredClone;
    w.AbortSignal = AbortSignal;
    w.fetch = async (route,options = {}) => {
      const res = await fetch(base+route,{ ...options,headers:{ ...options.headers,Origin:'http://sakila.test',Cookie:cookie } });
      if (res.headers.has('set-cookie')) cookie = res.headers.get('set-cookie').split(';')[0];
      return res;
    };
    for (const name of ['vendor/vue.global.prod.js','domain.js','store.js','remote-store.js']) w.eval(fs.readFileSync(path.join(__dirname,'../js',name),'utf8'));
    w.SakilaAPI = { async loadCatalog() { return [movie]; },async getMovie() { return movie; },getStatus() { return {warning:''}; } };
    w.eval(fs.readFileSync(path.join(__dirname,'../js/main.js'),'utf8'));
    const app = w.SakilaApp;
    try {
      for (let n=0;app.sessionLoading && n<100;n++) await new Promise(r=>setTimeout(r,10));
      assert.equal(app.accountReady,true);
      app.authMode='register';
      app.auth={ name:'Socio Vue',email:randomUUID()+'@test.example',password };
      await app.authenticate();
      assert.equal(app.user.name,'Socio Vue');
      await app.toggleFavorite(movie);
      await app.addToCart(movie,4);
      assert.equal(app.state.cart.length,1);
      app.customerEmail = 'prueba@example.test';
      await app.checkout();
      assert.equal(app.activeRentals.length,1);
      assert.equal(app.lastReservation.totalCents,4000);
      await app.returnRental(app.activeRentals[0].id);
      assert.equal(app.completedRentals.length,1);
      await app.logout();
      assert.equal(app.user,null);
      assert.equal(app.state.rentals.length,0);
      assert.deepEqual(errors,[]);
    } finally { app.$.appContext.app.unmount(); dom.window.close(); }
  });
});
