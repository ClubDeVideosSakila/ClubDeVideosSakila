const {test}=require('node:test');
const assert=require('node:assert/strict');
const {reserve}=require('../server/cinema.cjs');
const user={id:'11111111-1111-4111-8111-111111111111',name:'Prueba',email:'prueba@example.test'};
const funcion='22222222-2222-4222-8222-222222222222';
test('rechaza asientos duplicados, fuera de sala y selecciones excesivas antes de conectar',async()=>{
  for(const asientos of [[],['A1','A1'],['G1'],['A9'],['A1','A2','A3','A4','A5','A6','A7']]) await assert.rejects(reserve({},user,{funcion,asientos}),/Selecciona/);
});
test('conflicto de asiento revierte todas las entradas y libera la conexión',async()=>{
  const commands=[];
  const db={async query(sql){commands.push(sql);if(sql.startsWith('SELECT')) return {rows:[{id:funcion,precio_centavos:2500}]};if(sql.startsWith('INSERT'))throw Object.assign(Error('duplicate'),{code:'23505'});},release(){commands.push('release');}};
  await assert.rejects(reserve({connect:async()=>db},user,{funcion,asientos:['A1']}),/Alguien reservó/);
  assert.ok(commands.includes('ROLLBACK'));assert.ok(!commands.includes('COMMIT'));assert.equal(commands.at(-1),'release');
});
test('confirma tarifa del servidor y no envía correos sin consentimiento',async()=>{
  const db={async query(sql){if(sql.startsWith('SELECT'))return {rows:[{id:funcion,precio_centavos:2500}]};},release(){}};
  const result=await reserve({connect:async()=>db},user,{funcion,asientos:['A1','A2'],total:1});
  assert.equal(result.total,5000);assert.equal(result.tickets.length,2);assert.equal(result.correo,'No solicitado');
});
