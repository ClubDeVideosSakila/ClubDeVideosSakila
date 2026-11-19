const fs=require('node:fs');
const {Pool}=require('pg');
if(fs.existsSync('.env')) require('node:process').loadEnvFile('.env');
if(!process.env.DATABASE_URL) throw Error('Configura DATABASE_URL primero.');
const pool=new Pool({connectionString:process.env.DATABASE_URL});
(async()=>{
  const peliculas=(await pool.query('SELECT id FROM club.peliculas ORDER BY id LIMIT 3')).rows;
  for(let dia=1;dia<=7;dia++) for(let i=0;i<peliculas.length;i++) {
    await pool.query("INSERT INTO club.funciones(id,pelicula_id,inicio,sala) VALUES($1,$2,(((now() AT TIME ZONE 'America/La_Paz')::date+$3::integer)+time '18:00') AT TIME ZONE 'America/La_Paz',$4) ON CONFLICT(sala,inicio) DO NOTHING",[require('node:crypto').randomUUID(),peliculas[i].id,dia,'Sala '+(i+1)]);
  }
  console.log('Funciones de demostración creadas para los próximos siete días.');
})().catch(e=>{console.error(e.code||e.message);process.exitCode=1}).finally(()=>pool.end());
