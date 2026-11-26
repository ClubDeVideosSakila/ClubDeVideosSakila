CREATE TABLE IF NOT EXISTS club.funciones (
 id uuid PRIMARY KEY, pelicula_id varchar(12) NOT NULL REFERENCES club.peliculas(id),
 inicio timestamptz NOT NULL, sala text NOT NULL, precio_centavos integer NOT NULL DEFAULT 2500 CHECK(precio_centavos>0),
 UNIQUE(sala,inicio)
);
CREATE TABLE IF NOT EXISTS club.entradas (
 id uuid PRIMARY KEY, socio_id uuid NOT NULL REFERENCES club.socios(id),
 funcion_id uuid NOT NULL REFERENCES club.funciones(id), asiento varchar(3) NOT NULL CHECK(asiento ~ '^[A-F][1-8]$'),
 total_centavos integer NOT NULL CHECK(total_centavos>0), fecha_creacion timestamptz NOT NULL DEFAULT now(),
 UNIQUE(funcion_id,asiento)
);
