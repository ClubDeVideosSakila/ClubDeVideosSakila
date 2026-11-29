const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID, randomInt } = require('node:crypto');
const { Pool } = require('pg');
const { createServer, hashPassword, verifyPassword } = require('../server/app.cjs');
const { seedCatalog } = require('../server/catalog.cjs');
const { execFileSync } = require('node:child_process');
const D = require('../shared/domain.mjs');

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
  await seedCatalog(pool);
  const movie = { id:'tt'+randomInt(100000000,900000000),title:'Test movie',originalTitle:'Test movie',year:1994,runtime:142,genres:['Drama'],certification:'Sin clasificación',overview:'Sinopsis.',cast:['Actor'],poster:'',language:'No disponible',trailer:null };
  const movieAPI = { async getMovie(id) {
    if (id === 'tt0000000') throw Object.assign(new Error('Ausente'), {status:404});
    if (id === 'tt0000001') throw new Error('Proveedor temporalmente desconectado');
    return {...movie,id,title:'Ficha externa',genres:['Drama','Aventura'],overview:'Una sinopsis de prueba.'};
  } };
  const server = createServer({ pool,origin:'http://sakila.test',movieAPI });
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
  const base = `http://127.0.0.1:${server.address().port}`;
  async function request(route, body, cookie = '', origin = 'http://sakila.test') {
    const res = await fetch(base + '/api/' + route,{ method:body === undefined ? 'GET' : 'POST',headers:{ 'Content-Type':'application/json',Origin:origin,Cookie:cookie },body:body === undefined ? undefined : JSON.stringify(body) });
    return { status:res.status,body:await res.json(),cookie:res.headers.get('set-cookie')?.split(';')[0],headers:res.headers };
  }
  const email = randomUUID() + '@test.example';
  const password = 'clave-de-prueba-123';
  let a,b,admin,adminEmail,adminPassword;
  await t.test('registro, login y cookie HttpOnly; no se exponen hashes',async () => {
    a = await request('register',{ name:'Socio Uno',email,password,role:'admin' });
    b = await request('register',{ name:'Socio Dos',email:randomUUID()+'@test.example',password });
    assert.equal(a.status,200); assert.equal(b.status,200);
    assert.match(a.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/);
    assert.equal(a.body.user.password_hash,undefined);
    assert.equal(a.body.user.role,'socio');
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
  await t.test('la cuenta administrativa se aprovisiona desde la consola y el servidor comprueba el rol', async () => {
    adminEmail = randomUUID()+'@test.example';
    const output = execFileSync(process.execPath, [path.join(__dirname,'../scripts/admin-crear.cjs'), adminEmail], {
      encoding: 'utf8', env: { ...process.env, DATABASE_URL: url.href }
    });
    adminPassword = /Contraseña: (\S+)/.exec(output)[1];
    admin = await request('login', { email: adminEmail, password: adminPassword });
    assert.equal(admin.body.user.role,'admin');
    assert.equal((await request('session',undefined,admin.cookie)).body.user.role,'admin');
    for (const [route, data] of [['dashboard',undefined],['lookup/'+movie.id,undefined],['update',movie],['add',movie],['remove',{id:movie.id}],['restore',{id:movie.id}]]) {
      assert.equal((await request('admin/'+route,data)).status,401);
      assert.equal((await request('admin/'+route,data,a.cookie)).status,403);
    }
    assert.equal((await request('actions/addToCart',{id:movie.id,days:1},a.cookie)).status,404);
    assert.equal((await request('admin/add',{...movie,copies:0},admin.cookie)).status,400);
    assert.equal((await request('admin/add',{...movie,copies:5},admin.cookie)).status,200);
    assert.equal((await request('admin/add',{...movie,copies:5},admin.cookie)).status,409);
  });
  await t.test('buscar una ficha distingue ID inválido, ausencia y caída del proveedor sin modificar el catálogo',async () => {
    const before = (await request('catalog')).body.movies.length;
    assert.equal((await request('admin/lookup/invalido',undefined,admin.cookie)).status,400);
    assert.equal((await request('admin/lookup/tt0000000',undefined,admin.cookie)).status,404);
    assert.equal((await request('admin/lookup/tt0000001',undefined,admin.cookie)).status,502);
    const result = await request('admin/lookup/'+movie.id,undefined,admin.cookie);
    assert.equal(result.body.movie.title,'Ficha externa');
    assert.equal((await request('catalog')).body.movies.length,before);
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
    assert.equal((await request('admin/add',{...movie,id:other,copies:1},admin.cookie)).status,200);
    await request('actions/addToCart',{ id:other,days:2 },b.cookie);
    await pool.query('UPDATE club.peliculas SET ejemplares=0 WHERE id=$1',[other]);
    const response = await request('actions/checkout',{},b.cookie);
    assert.equal(response.status,409);
    const state = (await request('state',undefined,b.cookie)).body.state;
    assert.equal(state.cart.length,2); assert.equal(state.rentals.length,0);
  });
  await t.test('retirar una película conserva el historial y permite devolver un préstamo en curso', async () => {
    const stats = () => request('admin/dashboard',undefined,admin.cookie).then(x=>x.body.stats);
    const before = await stats();
    await request('actions/addToCart',{id:movie.id,days:1},a.cookie);
    const loan = (await request('actions/checkout',{},a.cookie)).body.result[0];
    const row = (await request('admin/dashboard',undefined,admin.cookie)).body.movies.find(m => m.id === movie.id);
    const changes = { id:movie.id,title:'Ficha revisada',copies:0,year:1998,genres:['Drama'],overview:'Revisada',poster:'',version:row.version };
    assert.equal((await request('admin/update',changes,admin.cookie)).status,409);
    changes.copies = 2;
    assert.equal((await request('admin/update',changes,admin.cookie)).status,200);
    assert.equal((await request('admin/update',changes,admin.cookie)).status,409);
    const catalog = (await request('catalog')).body;
    assert.equal(catalog.availability[movie.id],1);
    const revised = catalog.movies.find(m=>m.id===movie.id);
    assert.equal(revised.title,changes.title);
    assert.deepEqual(revised.cast,movie.cast);
    const during = await stats();
    assert.equal(during.active, before.active+1);
    assert.equal(during.rentals, before.rentals+1);
    assert.equal((await request('admin/remove',{id:movie.id},admin.cookie)).status,200);
    assert.ok(!(await request('catalog')).body.movies.some(x=>x.id===movie.id));
    assert.ok(!(await request('state',undefined,b.cookie)).body.state.cart.some(x=>x.movie.id===movie.id));
    assert.equal((await request('actions/toggleFavorite',{id:movie.id},b.cookie)).status,404);
    assert.equal((await request('actions/addToCart',{id:movie.id,days:2},b.cookie)).status,404);
    assert.equal((await request('actions/returnRental',{id:loan.id},a.cookie)).status,200);
    const after = await stats();
    assert.equal(after.active, before.active);
    assert.equal(after.returned, before.returned+1);
    assert.equal((await request('admin/restore',{id:movie.id},admin.cookie)).status,200);
    assert.ok((await request('catalog')).body.movies.some(x=>x.id===movie.id));
  });
  await t.test('cambio de clave verifica la anterior y revoca solo las sesiones del titular',async () => {
    const nueva = 'clave-nueva-segura-123';
    const correo = randomUUID()+'@test.example';
    const first = await request('register',{name:'Socio Clave',email:correo,password});
    const second = await request('login',{email:correo,password});
    assert.equal((await request('account/password',{currentPassword:password,newPassword:nueva})).status,401);
    assert.equal((await request('account/password',{currentPassword:'X'.repeat(12),newPassword:nueva},first.cookie)).status,401);
    assert.equal((await request('account/password',{currentPassword:password,newPassword:'corta'},first.cookie)).status,400);
    assert.equal((await request('account/password',{currentPassword:password,newPassword:nueva},first.cookie)).status,200);
    assert.equal((await request('session',undefined,second.cookie)).body.user,null);
    assert.equal((await request('login',{email:correo,password})).status,401);
    assert.equal((await request('login',{email:correo,password:nueva})).status,200);
    assert.equal((await request('session',undefined,admin.cookie)).body.user.role,'admin');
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
    const dom = new JSDOM(fs.readFileSync(path.join(__dirname,'../vue/index.html'),'utf8'),{ url:base+'/index.html#/cuenta',runScripts:'outside-only',virtualConsole:vc });
    const w = dom.window;
    let cookie = '';
    w.structuredClone = structuredClone;
    w.AbortSignal = AbortSignal;
    w.fetch = async (route,options = {}) => {
      const res = await fetch(base+route,{ ...options,headers:{ ...options.headers,Origin:'http://sakila.test',Cookie:cookie } });
      if (res.headers.has('set-cookie')) cookie = res.headers.get('set-cookie').split(';')[0];
      return res;
    };
    w.eval(fs.readFileSync(path.join(__dirname,'.build/portal.js'),'utf8'));
    const mounted = w.SakilaTest.mountClub();
    const app = mounted.club;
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
      assert.equal(w.document.querySelector('a[href="#/admin"]'),null);
      app.authMode='login';
      app.auth={email:adminEmail,password:adminPassword};
      await app.authenticate();
      assert.ok(w.document.querySelector('a[href="#/admin"]'));
      w.location.hash='#/admin';
      await new Promise(resolve=>w.addEventListener('hashchange',resolve,{once:true}));
      for (let n=0;app.adminLoading && n<100;n++) await new Promise(r=>setTimeout(r,10));
      assert.ok(w.document.querySelector('#stats-titulo'));
      assert.ok(app.dashboard.stats.rentals>=2);
      const addedId = 'tt'+randomInt(100000000,900000000);
      const waitFor = async condition => {
        for (let n=0;n<150;n++) { if (condition()) return; await new Promise(resolve=>setTimeout(resolve,10)); }
        assert.ok(condition(),'No se completó el cambio en el formulario');
      };
      const within = selector => w.document.querySelector('.admin-form '+selector);
      app.adminForm.id = 'tt0000001';
      app.adminForm.title = 'Borrador manual';
      await w.SakilaTest.nextTick();
      within('[type=button]').click();
      await waitFor(()=>within('[role=status]')?.textContent.includes('manualmente'));
      assert.equal(app.adminForm.title,'Borrador manual');
      app.adminForm.id = addedId;
      await w.SakilaTest.nextTick();
      within('[type=button]').click();
      await waitFor(()=>app.adminForm.title === 'Ficha externa');
      assert.equal(app.adminForm.year,movie.year);
      assert.equal(app.adminForm.genre,'Drama, Aventura');
      app.adminForm.title = 'Estreno revisado';
      app.adminForm.copies = 2;
      await app.changeCatalog('add');
      assert.ok(app.inventory.some(m=>m.id===addedId && m.active));
      const row=[...w.document.querySelectorAll('.admin-inventory li')].find(el=>el.textContent.includes(addedId));
      [...row.querySelectorAll('button')].find(button=>button.textContent==='Editar').click();
      await w.SakilaTest.nextTick();
      assert.equal(within('#alta-imdb').readOnly,true);
      assert.equal(app.adminForm.title,'Estreno revisado');
      app.adminForm.title='Edición compartida';
      app.adminForm.copies=4;
      within('[type=submit]').click();
      await waitFor(()=>!app.busy && app.inventory.some(m=>m.id===addedId && m.title==='Edición compartida' && m.copies===4));
      const publicCatalog = (await request('catalog')).body;
      assert.equal(publicCatalog.availability[addedId],4);
      assert.equal(publicCatalog.movies.find(m=>m.id===addedId).title,'Edición compartida');
      [...row.querySelectorAll('button')].find(button=>button.textContent==='Retirar').click();
      await w.SakilaTest.nextTick();
      assert.match(row.textContent,/Confirmar retiro/);
      row.querySelector('.button--primary').click();
      for (let n=0;app.busy && n<100;n++) await new Promise(r=>setTimeout(r,10));
      assert.ok(app.inventory.some(m=>m.id===addedId && !m.active));
      await app.logout();
      assert.equal(w.document.querySelector('#stats-titulo'),null);
      assert.deepEqual(errors,[]);
    } finally { mounted.app.unmount(); dom.window.close(); }
  });
});
