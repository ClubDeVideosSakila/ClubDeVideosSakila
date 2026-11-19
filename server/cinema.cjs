const { randomUUID } = require('node:crypto');
const { fail } = require('./repository.cjs');
async function list(pool) {
  return (await pool.query(`SELECT f.*,p.titulo,ARRAY(SELECT asiento FROM club.entradas e WHERE e.funcion_id=f.id) ocupados FROM club.funciones f JOIN club.peliculas p ON p.id=f.pelicula_id WHERE inicio>now() ORDER BY inicio`)).rows;
}
async function reserve(pool,user,body) {
  if (!/^[a-f0-9-]{36}$/i.test(body.funcion || '') || !Array.isArray(body.asientos) || body.asientos.length<1 || body.asientos.length>6 || new Set(body.asientos).size!==body.asientos.length || body.asientos.some(s=>typeof s!=='string'|| !/^[A-F][1-8]$/.test(s))) throw fail('Selecciona entre uno y seis asientos válidos.');
  const db=await pool.connect(); let tickets, show;
  try {
    await db.query('BEGIN');
    show=(await db.query('SELECT f.*,p.titulo FROM club.funciones f JOIN club.peliculas p ON p.id=f.pelicula_id WHERE f.id=$1 AND inicio>now() FOR UPDATE OF f',[body.funcion])).rows[0];
    if(!show) throw fail('Esta función ya no está disponible.',409);
    tickets=[];
    for(const seat of body.asientos) {
      const id=randomUUID();
      await db.query('INSERT INTO club.entradas(id,socio_id,funcion_id,asiento,total_centavos) VALUES($1,$2,$3,$4,$5)',[id,user.id,show.id,seat,show.precio_centavos]);
      tickets.push(id);
    }
    await db.query('COMMIT');
  } catch(e) { await db.query('ROLLBACK'); if(e.code==='23505') throw fail('Alguien reservó uno de esos asientos. Actualiza el mapa y elige otros.',409); throw e; }
  finally { db.release(); }
  let correo='No configurado';
  if(body.correo===true && process.env.EMAILJS_SERVICE_ID && process.env.EMAILJS_TEMPLATE_ID && process.env.EMAILJS_PUBLIC_KEY) {
    try {
      const response=await fetch('https://api.emailjs.com/api/v1.0/email/send',{method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(10000),body:JSON.stringify({service_id:process.env.EMAILJS_SERVICE_ID,template_id:process.env.EMAILJS_TEMPLATE_ID,user_id:process.env.EMAILJS_PUBLIC_KEY,accessToken:process.env.EMAILJS_PRIVATE_KEY || undefined,template_params:{to_email:user.email,to_name:user.name,pelicula:show.titulo,funcion:new Date(show.inicio).toLocaleString('es-BO',{timeZone:'America/La_Paz'}),sala:show.sala,asientos:body.asientos.join(', '),total:(show.precio_centavos*body.asientos.length/100).toFixed(2),referencia:tickets.join(', ')}})});
      correo=response.ok?'Enviado':'No se pudo enviar';
    } catch { correo='No se pudo enviar'; }
  } else if(!body.correo) correo='No solicitado';
  return {tickets,correo,total:show.precio_centavos*body.asientos.length};
}
module.exports={list,reserve};
