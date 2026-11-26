BEGIN;
DO $migracion$
BEGIN
  IF to_regclass('club.users') IS NOT NULL THEN
    IF to_regclass('club.socios') IS NOT NULL THEN
      RAISE EXCEPTION 'Existen club.users y club.socios; revisa ambas antes de migrar.';
    END IF;
    ALTER TABLE club.users RENAME TO socios;
  END IF;
  IF to_regclass('club.sessions') IS NOT NULL THEN
    IF to_regclass('club.sesiones') IS NOT NULL THEN
      RAISE EXCEPTION 'Existen club.sessions y club.sesiones; revisa ambas antes de migrar.';
    END IF;
    ALTER TABLE club.sessions RENAME TO sesiones;
  END IF;
  IF to_regclass('club.movies') IS NOT NULL THEN
    IF to_regclass('club.peliculas') IS NOT NULL THEN
      RAISE EXCEPTION 'Existen club.movies y club.peliculas; revisa ambas antes de migrar.';
    END IF;
    ALTER TABLE club.movies RENAME TO peliculas;
  END IF;
  IF to_regclass('club.cart') IS NOT NULL THEN
    IF to_regclass('club.carrito') IS NOT NULL THEN
      RAISE EXCEPTION 'Existen club.cart y club.carrito; revisa ambas antes de migrar.';
    END IF;
    ALTER TABLE club.cart RENAME TO carrito;
  END IF;
  IF to_regclass('club.favorites') IS NOT NULL THEN
    IF to_regclass('club.favoritos') IS NOT NULL THEN
      RAISE EXCEPTION 'Existen club.favorites y club.favoritos; revisa ambas antes de migrar.';
    END IF;
    ALTER TABLE club.favorites RENAME TO favoritos;
  END IF;
  IF to_regclass('club.rentals') IS NOT NULL THEN
    IF to_regclass('club.alquileres') IS NOT NULL THEN
      RAISE EXCEPTION 'Existen club.rentals y club.alquileres; revisa ambas antes de migrar.';
    END IF;
    ALTER TABLE club.rentals RENAME TO alquileres;
  END IF;
  IF to_regclass('club.availability') IS NOT NULL THEN
    IF to_regclass('club.disponibilidad') IS NOT NULL THEN
      RAISE EXCEPTION 'Existen club.availability y club.disponibilidad; revisa ambas antes de migrar.';
    END IF;
    ALTER VIEW club.availability RENAME TO disponibilidad;
  END IF;
  IF to_regclass('club.pending_returns') IS NOT NULL THEN
    IF to_regclass('club.devoluciones_pendientes') IS NOT NULL THEN
      RAISE EXCEPTION 'Existen club.pending_returns y club.devoluciones_pendientes; revisa ambas antes de migrar.';
    END IF;
    ALTER VIEW club.pending_returns RENAME TO devoluciones_pendientes;
  END IF;
END;
$migracion$;

DO $columnas$
DECLARE
  relacion text;
  cambio record;
BEGIN
  FOREACH relacion IN ARRAY ARRAY['socios','sesiones','peliculas','carrito','favoritos','alquileres','disponibilidad','devoluciones_pendientes'] LOOP
    FOR cambio IN SELECT * FROM (VALUES ('name','nombre'),('email','correo'),('password_hash','hash_contrasena'),('created_at','fecha_creacion'),('token_hash','hash_token'),('user_id','socio_id'),('expires_at','fecha_expiracion'),('title','titulo'),('metadata','metadatos'),('copies','ejemplares'),('updated_at','fecha_actualizacion'),('movie_id','pelicula_id'),('days','dias'),('daily_rate_cents','tarifa_diaria_centavos'),('late_rate_cents','tarifa_mora_centavos'),('total_cents','total_centavos'),('start_date','fecha_inicio'),('due_date','fecha_vencimiento'),('returned_date','fecha_devolucion'),('late_fee_cents','multa_centavos'),('available','disponibles'),('late_days','dias_retraso'),('fine_cents','multa_centavos')) AS nombres(anterior,nuevo) LOOP
      IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='club' AND table_name=relacion AND column_name=cambio.anterior) THEN
        EXECUTE format('ALTER TABLE club.%I RENAME COLUMN %I TO %I',relacion,cambio.anterior,cambio.nuevo);
      END IF;
    END LOOP;
  END LOOP;
END;
$columnas$;
ALTER INDEX IF EXISTS club.sessions_expiration RENAME TO sesiones_expiracion;
ALTER INDEX IF EXISTS club.one_active_rental_per_member RENAME TO un_alquiler_activo_por_socio;
ALTER INDEX IF EXISTS club.rentals_member_history RENAME TO alquileres_historial_socio;
ALTER INDEX IF EXISTS club.rentals_availability RENAME TO alquileres_disponibilidad;
COMMIT;
