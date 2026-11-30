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

CREATE SCHEMA IF NOT EXISTS club;

CREATE TABLE IF NOT EXISTS club.socios (
  id uuid PRIMARY KEY,
  nombre varchar(80) NOT NULL CHECK (length(trim(nombre)) >= 2),
  correo varchar(254) NOT NULL UNIQUE CHECK (correo = lower(correo)),
  hash_contrasena text NOT NULL,
  fecha_creacion timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE club.socios ADD COLUMN IF NOT EXISTS rol text NOT NULL DEFAULT 'socio' CHECK (rol IN ('socio','admin'));

CREATE TABLE IF NOT EXISTS club.sesiones (
  hash_token char(64) PRIMARY KEY,
  socio_id uuid NOT NULL REFERENCES club.socios(id) ON DELETE CASCADE,
  fecha_expiracion timestamptz NOT NULL,
  fecha_creacion timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE club.sesiones ADD COLUMN IF NOT EXISTS reto_pages text;
CREATE INDEX IF NOT EXISTS sesiones_expiracion ON club.sesiones(fecha_expiracion);

CREATE TABLE IF NOT EXISTS club.peliculas (
  id varchar(12) PRIMARY KEY CHECK (id ~ '^tt[0-9]{7,10}$'),
  titulo text NOT NULL,
  metadatos jsonb NOT NULL CHECK (jsonb_typeof(metadatos) = 'object' AND metadatos->>'id' = id),
  ejemplares integer NOT NULL DEFAULT 5 CHECK (ejemplares BETWEEN 0 AND 10000),
  fecha_actualizacion timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE club.peliculas ADD COLUMN IF NOT EXISTS activa boolean NOT NULL DEFAULT true;

CREATE TABLE IF NOT EXISTS club.carrito (
  socio_id uuid NOT NULL REFERENCES club.socios(id) ON DELETE CASCADE,
  pelicula_id varchar(12) NOT NULL REFERENCES club.peliculas(id),
  dias integer NOT NULL CHECK (dias BETWEEN 1 AND 30),
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(socio_id, pelicula_id)
);

CREATE TABLE IF NOT EXISTS club.favoritos (
  socio_id uuid NOT NULL REFERENCES club.socios(id) ON DELETE CASCADE,
  pelicula_id varchar(12) NOT NULL REFERENCES club.peliculas(id),
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(socio_id, pelicula_id)
);

CREATE TABLE IF NOT EXISTS club.alquileres (
  id uuid PRIMARY KEY,
  socio_id uuid NOT NULL REFERENCES club.socios(id),
  pelicula_id varchar(12) NOT NULL REFERENCES club.peliculas(id),
  dias integer NOT NULL CHECK (dias BETWEEN 1 AND 30),
  tarifa_diaria_centavos integer NOT NULL CHECK (tarifa_diaria_centavos > 0),
  tarifa_mora_centavos integer NOT NULL CHECK (tarifa_mora_centavos >= 0),
  total_centavos integer NOT NULL CHECK (total_centavos = dias * tarifa_diaria_centavos),
  fecha_inicio date NOT NULL,
  fecha_vencimiento date NOT NULL CHECK (fecha_vencimiento = fecha_inicio + dias),
  fecha_devolucion date CHECK (fecha_devolucion >= fecha_inicio),
  multa_centavos integer,
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  CHECK ((fecha_devolucion IS NULL AND multa_centavos IS NULL) OR
    (fecha_devolucion IS NOT NULL AND multa_centavos IS NOT NULL AND
     multa_centavos = greatest(0, fecha_devolucion - fecha_vencimiento) * tarifa_mora_centavos))
);
CREATE UNIQUE INDEX IF NOT EXISTS un_alquiler_activo_por_socio ON club.alquileres(socio_id,pelicula_id) WHERE fecha_devolucion IS NULL;
CREATE INDEX IF NOT EXISTS alquileres_historial_socio ON club.alquileres(socio_id,fecha_creacion DESC);
CREATE INDEX IF NOT EXISTS alquileres_disponibilidad ON club.alquileres(pelicula_id) WHERE fecha_devolucion IS NULL;

CREATE OR REPLACE VIEW club.disponibilidad AS
SELECT m.id, m.titulo, m.ejemplares, greatest(0, m.ejemplares - count(r.id)::integer) AS disponibles
FROM club.peliculas m LEFT JOIN club.alquileres r ON r.pelicula_id = m.id AND r.fecha_devolucion IS NULL
GROUP BY m.id;

CREATE OR REPLACE VIEW club.devoluciones_pendientes AS
SELECT r.id, u.nombre, u.correo, m.titulo, r.fecha_vencimiento,
 greatest(0, (now() AT TIME ZONE 'America/La_Paz')::date - r.fecha_vencimiento) AS dias_retraso,
 greatest(0, (now() AT TIME ZONE 'America/La_Paz')::date - r.fecha_vencimiento) * r.tarifa_mora_centavos AS multa_centavos
FROM club.alquileres r JOIN club.socios u ON u.id = r.socio_id JOIN club.peliculas m ON m.id = r.pelicula_id
WHERE r.fecha_devolucion IS NULL;
COMMIT;
