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

CREATE TABLE IF NOT EXISTS club.sesiones (
  hash_token char(64) PRIMARY KEY,
  socio_id uuid NOT NULL REFERENCES club.socios(id) ON DELETE CASCADE,
  fecha_expiracion timestamptz NOT NULL,
  fecha_creacion timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sesiones_expiracion ON club.sesiones(fecha_expiracion);

CREATE TABLE IF NOT EXISTS club.peliculas (
  id varchar(12) PRIMARY KEY CHECK (id ~ '^tt[0-9]{7,10}$'),
  titulo text NOT NULL,
  metadatos jsonb NOT NULL CHECK (jsonb_typeof(metadatos) = 'object' AND metadatos->>'id' = id),
  ejemplares integer NOT NULL DEFAULT 5 CHECK (ejemplares BETWEEN 0 AND 10000),
  fecha_actualizacion timestamptz NOT NULL DEFAULT now()
);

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
INSERT INTO club.peliculas(id,titulo,metadatos) VALUES ('tt0111161','The Shawshank Redemption','{"id":"tt0111161","title":"The Shawshank Redemption","originalTitle":"The Shawshank Redemption","year":1994,"runtime":142,"genres":["Drama"],"certification":"Sin clasificación","overview":"After a banker is sentenced to life in Shawshank Prison, he forms an unlikely friendship with a seasoned inmate and clings to hope amid cruelty and corruption.","cast":["Tim Robbins","Morgan Freeman","Bob Gunton"],"poster":"https://images.metahub.space/poster/small/tt0111161/img","language":"No disponible","trailer":"https://www.youtube.com/watch?v=PLl99DlL6b4"}'::jsonb) ON CONFLICT(id) DO UPDATE SET titulo=EXCLUDED.titulo, metadatos=EXCLUDED.metadatos, fecha_actualizacion=now();
INSERT INTO club.peliculas(id,titulo,metadatos) VALUES ('tt0068646','The Godfather','{"id":"tt0068646","title":"The Godfather","originalTitle":"The Godfather","year":1972,"runtime":175,"genres":["Crimen","Drama"],"certification":"Sin clasificación","overview":"The aging patriarch of an organized crime dynasty transfers control of his clandestine empire to his reluctant son.","cast":["Marlon Brando","Al Pacino","James Caan"],"poster":"https://images.metahub.space/poster/small/tt0068646/img","language":"No disponible","trailer":"https://www.youtube.com/watch?v=Ew9ngL1GZvs"}'::jsonb) ON CONFLICT(id) DO UPDATE SET titulo=EXCLUDED.titulo, metadatos=EXCLUDED.metadatos, fecha_actualizacion=now();
INSERT INTO club.peliculas(id,titulo,metadatos) VALUES ('tt0468569','The Dark Knight','{"id":"tt0468569","title":"The Dark Knight","originalTitle":"The Dark Knight","year":2008,"runtime":152,"genres":["Crimen","Suspenso"],"certification":"Sin clasificación","overview":"When a menace known as the Joker wreaks havoc and chaos on the people of Gotham, Batman, James Gordon and Harvey Dent must work together to put an end to the madness.","cast":["Christian Bale","Heath Ledger","Aaron Eckhart"],"poster":"https://images.metahub.space/poster/small/tt0468569/img","language":"No disponible","trailer":"https://www.youtube.com/watch?v=_PZpmTj1Q8Q"}'::jsonb) ON CONFLICT(id) DO UPDATE SET titulo=EXCLUDED.titulo, metadatos=EXCLUDED.metadatos, fecha_actualizacion=now();
INSERT INTO club.peliculas(id,titulo,metadatos) VALUES ('tt1375666','Inception','{"id":"tt1375666","title":"Inception","originalTitle":"Inception","year":2010,"runtime":148,"genres":["Aventura","Ciencia ficción","Suspenso"],"certification":"Sin clasificación","overview":"A thief who steals corporate secrets through the use of dream-sharing technology is given the inverse task of planting an idea into the mind of a CEO, but his tragic past may doom the project and his team to disaster.","cast":["Leonardo DiCaprio","Joseph Gordon-Levitt","Elliot Page"],"poster":"https://images.metahub.space/poster/small/tt1375666/img","language":"No disponible","trailer":"https://www.youtube.com/watch?v=cdx31ak4KbQ"}'::jsonb) ON CONFLICT(id) DO UPDATE SET titulo=EXCLUDED.titulo, metadatos=EXCLUDED.metadatos, fecha_actualizacion=now();
INSERT INTO club.peliculas(id,titulo,metadatos) VALUES ('tt0816692','Interstellar','{"id":"tt0816692","title":"Interstellar","originalTitle":"Interstellar","year":2014,"runtime":169,"genres":["Aventura","Ciencia ficción"],"certification":"Sin clasificación","overview":"In a dystopian future where Earth has become near-uninhabitable, a team of astronauts embark on a mission to find a new home for humanity.","cast":["Matthew McConaughey","Anne Hathaway","Jessica Chastain"],"poster":"https://images.metahub.space/poster/small/tt0816692/img","language":"No disponible","trailer":"https://www.youtube.com/watch?v=LY19rHKAaAg"}'::jsonb) ON CONFLICT(id) DO UPDATE SET titulo=EXCLUDED.titulo, metadatos=EXCLUDED.metadatos, fecha_actualizacion=now();
INSERT INTO club.peliculas(id,titulo,metadatos) VALUES ('tt0133093','The Matrix','{"id":"tt0133093","title":"The Matrix","originalTitle":"The Matrix","year":1999,"runtime":136,"genres":["Acción","Ciencia ficción"],"certification":"Sin clasificación","overview":"A computer hacker discovers that his life is nothing more than an elaborate simulation run by an evil AI.","cast":["Keanu Reeves","Laurence Fishburne","Carrie-Anne Moss"],"poster":"https://images.metahub.space/poster/small/tt0133093/img","language":"No disponible","trailer":"https://www.youtube.com/watch?v=FVI84Dfx2-I"}'::jsonb) ON CONFLICT(id) DO UPDATE SET titulo=EXCLUDED.titulo, metadatos=EXCLUDED.metadatos, fecha_actualizacion=now();
INSERT INTO club.peliculas(id,titulo,metadatos) VALUES ('tt0109830','Forrest Gump','{"id":"tt0109830","title":"Forrest Gump","originalTitle":"Forrest Gump","year":1994,"runtime":142,"genres":["Drama","Romance"],"certification":"Sin clasificación","overview":"The history of the United States from the 1950s to the ''70s unfolds from the perspective of an Alabama man with an IQ of 75, who yearns to be reunited with his childhood sweetheart.","cast":["Tom Hanks","Robin Wright","Gary Sinise"],"poster":"https://images.metahub.space/poster/small/tt0109830/img","language":"No disponible","trailer":"https://www.youtube.com/watch?v=0jKUpBmYO1Q"}'::jsonb) ON CONFLICT(id) DO UPDATE SET titulo=EXCLUDED.titulo, metadatos=EXCLUDED.metadatos, fecha_actualizacion=now();
INSERT INTO club.peliculas(id,titulo,metadatos) VALUES ('tt0110912','Pulp Fiction','{"id":"tt0110912","title":"Pulp Fiction","originalTitle":"Pulp Fiction","year":1994,"runtime":154,"genres":["Crimen","Drama"],"certification":"Sin clasificación","overview":"The lives of two mob hitmen, a boxer, a gangster and his wife, and a pair of diner bandits intertwine in four tales of violence and redemption.","cast":["John Travolta","Uma Thurman","Samuel L. Jackson"],"poster":"https://images.metahub.space/poster/small/tt0110912/img","language":"No disponible","trailer":"https://www.youtube.com/watch?v=tGpTpVyI_OQ"}'::jsonb) ON CONFLICT(id) DO UPDATE SET titulo=EXCLUDED.titulo, metadatos=EXCLUDED.metadatos, fecha_actualizacion=now();
INSERT INTO club.peliculas(id,titulo,metadatos) VALUES ('tt0120737','The Lord of the Rings: The Fellowship of the Ring','{"id":"tt0120737","title":"The Lord of the Rings: The Fellowship of the Ring","originalTitle":"The Lord of the Rings: The Fellowship of the Ring","year":2001,"runtime":179,"genres":["Aventura","Drama","Fantasía"],"certification":"Sin clasificación","overview":"A meek Hobbit from the Shire and eight companions set out on a journey to destroy the powerful One Ring and save Middle-earth from the Dark Lord Sauron.","cast":["Elijah Wood","Ian McKellen","Orlando Bloom"],"poster":"https://images.metahub.space/poster/small/tt0120737/img","language":"No disponible","trailer":"https://www.youtube.com/watch?v=_nZdmwHrcnw"}'::jsonb) ON CONFLICT(id) DO UPDATE SET titulo=EXCLUDED.titulo, metadatos=EXCLUDED.metadatos, fecha_actualizacion=now();
INSERT INTO club.peliculas(id,titulo,metadatos) VALUES ('tt0167260','The Lord of the Rings: The Return of the King','{"id":"tt0167260","title":"The Lord of the Rings: The Return of the King","originalTitle":"The Lord of the Rings: The Return of the King","year":2003,"runtime":201,"genres":["Aventura","Drama","Fantasía"],"certification":"Sin clasificación","overview":"Gandalf and Aragorn lead the World of Men against Sauron''s army to draw his gaze from Frodo and Sam as they approach Mount Doom with the One Ring.","cast":["Elijah Wood","Viggo Mortensen","Ian McKellen"],"poster":"https://images.metahub.space/poster/small/tt0167260/img","language":"No disponible","trailer":"https://www.youtube.com/watch?v=zckJCxYxn1g"}'::jsonb) ON CONFLICT(id) DO UPDATE SET titulo=EXCLUDED.titulo, metadatos=EXCLUDED.metadatos, fecha_actualizacion=now();
INSERT INTO club.peliculas(id,titulo,metadatos) VALUES ('tt0245429','Spirited Away','{"id":"tt0245429","title":"Spirited Away","originalTitle":"Spirited Away","year":2003,"runtime":125,"genres":["Animación","Aventura","Familiar"],"certification":"Sin clasificación","overview":"During her family''s move to the suburbs, a sullen 10-year-old girl wanders into a world ruled by gods, witches and spirits, and where humans are changed into beasts.","cast":["Miyu Irino","Rumi Hiiragi","Mari Natsuki"],"poster":"https://images.metahub.space/poster/small/tt0245429/img","language":"No disponible","trailer":"https://www.youtube.com/watch?v=GAp2_0JJskk"}'::jsonb) ON CONFLICT(id) DO UPDATE SET titulo=EXCLUDED.titulo, metadatos=EXCLUDED.metadatos, fecha_actualizacion=now();
INSERT INTO club.peliculas(id,titulo,metadatos) VALUES ('tt2380307','Coco','{"id":"tt2380307","title":"Coco","originalTitle":"Coco","year":2017,"runtime":105,"genres":["Animación","Aventura","Drama"],"certification":"Sin clasificación","overview":"Aspiring musician Miguel, confronted with his family''s ancestral ban on music, enters the Land of the Dead to find his great-great-grandfather, a legendary singer.","cast":["Anthony Gonzalez","Gael García Bernal","Benjamin Bratt"],"poster":"https://images.metahub.space/poster/small/tt2380307/img","language":"No disponible","trailer":"https://www.youtube.com/watch?v=Rvr68u6k5sI"}'::jsonb) ON CONFLICT(id) DO UPDATE SET titulo=EXCLUDED.titulo, metadatos=EXCLUDED.metadatos, fecha_actualizacion=now();
INSERT INTO club.peliculas(id,titulo,metadatos) VALUES ('tt0910970','WALL·E','{"id":"tt0910970","title":"WALL·E","originalTitle":"WALL·E","year":2008,"runtime":98,"genres":["Animación","Aventura","Familiar"],"certification":"Sin clasificación","overview":"In a future where humans have temporarily abandoned Earth, a trash-compacting robot falls in love with a flying droid and helps her on her quest to restore hope to mankind.","cast":["Ben Burtt","Elissa Knight","Jeff Garlin"],"poster":"https://images.metahub.space/poster/small/tt0910970/img","language":"No disponible","trailer":"https://www.youtube.com/watch?v=Tbr_L9Gap_M"}'::jsonb) ON CONFLICT(id) DO UPDATE SET titulo=EXCLUDED.titulo, metadatos=EXCLUDED.metadatos, fecha_actualizacion=now();
INSERT INTO club.peliculas(id,titulo,metadatos) VALUES ('tt0114709','Toy Story','{"id":"tt0114709","title":"Toy Story","originalTitle":"Toy Story","year":1995,"runtime":81,"genres":["Animación","Aventura","Comedia"],"certification":"Sin clasificación","overview":"A cowboy doll is profoundly jealous when a new spaceman action figure supplants him as the top toy in a boy''s bedroom. When circumstances separate them from their owner, the duo have to put aside their differences to return to him.","cast":["Tom Hanks","Tim Allen","Don Rickles"],"poster":"https://images.metahub.space/poster/small/tt0114709/img","language":"No disponible","trailer":"https://www.youtube.com/watch?v=CxwTLktovTU"}'::jsonb) ON CONFLICT(id) DO UPDATE SET titulo=EXCLUDED.titulo, metadatos=EXCLUDED.metadatos, fecha_actualizacion=now();
INSERT INTO club.peliculas(id,titulo,metadatos) VALUES ('tt4633694','Spider-Man: Into the Spider-Verse','{"id":"tt4633694","title":"Spider-Man: Into the Spider-Verse","originalTitle":"Spider-Man: Into the Spider-Verse","year":2018,"runtime":117,"genres":["Animación","Acción","Aventura"],"certification":"Sin clasificación","overview":"Teen Miles Morales becomes the Spider-Man of his universe and must join with five spider-powered individuals from other dimensions to stop a threat for all realities.","cast":["Shameik Moore","Jake Johnson","Hailee Steinfeld"],"poster":"https://images.metahub.space/poster/small/tt4633694/img","language":"No disponible","trailer":"https://www.youtube.com/watch?v=tg52up16eq0"}'::jsonb) ON CONFLICT(id) DO UPDATE SET titulo=EXCLUDED.titulo, metadatos=EXCLUDED.metadatos, fecha_actualizacion=now();
INSERT INTO club.peliculas(id,titulo,metadatos) VALUES ('tt4154796','Avengers: Endgame','{"id":"tt4154796","title":"Avengers: Endgame","originalTitle":"Avengers: Endgame","year":2019,"runtime":181,"genres":["Acción","Aventura","Ciencia ficción"],"certification":"Sin clasificación","overview":"After the devastating events of Avengers: Infinity War (2018), the universe is in ruins. With the help of remaining allies, the Avengers assemble once more in order to reverse Thanos'' actions and restore balance to the universe.","cast":["Robert Downey Jr.","Chris Evans","Mark Ruffalo"],"poster":"https://images.metahub.space/poster/small/tt4154796/img","language":"No disponible","trailer":"https://www.youtube.com/watch?v=L2NAh3CIdig"}'::jsonb) ON CONFLICT(id) DO UPDATE SET titulo=EXCLUDED.titulo, metadatos=EXCLUDED.metadatos, fecha_actualizacion=now();
INSERT INTO club.peliculas(id,titulo,metadatos) VALUES ('tt6751668','Parasite','{"id":"tt6751668","title":"Parasite","originalTitle":"Parasite","year":2019,"runtime":133,"genres":["Drama","Suspenso"],"certification":"Sin clasificación","overview":"Greed and class discrimination threaten the newly formed symbiotic relationship between the wealthy Park family and the destitute Kim clan.","cast":["Song Kang-ho","Lee Sun-kyun","Cho Yeo-jeong"],"poster":"https://images.metahub.space/poster/small/tt6751668/img","language":"No disponible","trailer":"https://www.youtube.com/watch?v=bM9QabAojCg"}'::jsonb) ON CONFLICT(id) DO UPDATE SET titulo=EXCLUDED.titulo, metadatos=EXCLUDED.metadatos, fecha_actualizacion=now();
INSERT INTO club.peliculas(id,titulo,metadatos) VALUES ('tt7286456','Joker','{"id":"tt7286456","title":"Joker","originalTitle":"Joker","year":2019,"runtime":122,"genres":["Drama"],"certification":"Sin clasificación","overview":"Arthur Fleck, a party clown and a failed stand-up comedian, leads an impoverished life with his ailing mother. However, when society shuns him and brands him as a freak, he decides to embrace the life of chaos in Gotham City.","cast":["Joaquin Phoenix","Robert De Niro","Zazie Beetz"],"poster":"https://images.metahub.space/poster/small/tt7286456/img","language":"No disponible","trailer":"https://www.youtube.com/watch?v=-RFFRxcoKfA"}'::jsonb) ON CONFLICT(id) DO UPDATE SET titulo=EXCLUDED.titulo, metadatos=EXCLUDED.metadatos, fecha_actualizacion=now();
INSERT INTO club.peliculas(id,titulo,metadatos) VALUES ('tt1853728','Django Unchained','{"id":"tt1853728","title":"Django Unchained","originalTitle":"Django Unchained","year":2012,"runtime":165,"genres":["Drama","Western"],"certification":"Sin clasificación","overview":"With the help of a German bounty-hunter, a freed slave sets out to rescue his wife from a brutal plantation owner in Mississippi.","cast":["Jamie Foxx","Christoph Waltz","Leonardo DiCaprio"],"poster":"https://images.metahub.space/poster/small/tt1853728/img","language":"No disponible","trailer":"https://www.youtube.com/watch?v=_iH0UBYDI4g"}'::jsonb) ON CONFLICT(id) DO UPDATE SET titulo=EXCLUDED.titulo, metadatos=EXCLUDED.metadatos, fecha_actualizacion=now();
INSERT INTO club.peliculas(id,titulo,metadatos) VALUES ('tt0120815','Saving Private Ryan','{"id":"tt0120815","title":"Saving Private Ryan","originalTitle":"Saving Private Ryan","year":1998,"runtime":169,"genres":["Drama","Bélico"],"certification":"Sin clasificación","overview":"Following the Normandy Landings, a group of U.S. soldiers go behind enemy lines to retrieve a paratrooper whose brothers have been killed in action.","cast":["Tom Hanks","Matt Damon","Tom Sizemore"],"poster":"https://images.metahub.space/poster/small/tt0120815/img","language":"No disponible","trailer":"https://www.youtube.com/watch?v=y4SA9yUDgW8"}'::jsonb) ON CONFLICT(id) DO UPDATE SET titulo=EXCLUDED.titulo, metadatos=EXCLUDED.metadatos, fecha_actualizacion=now();
INSERT INTO club.peliculas(id,titulo,metadatos) VALUES ('tt0110357','The Lion King','{"id":"tt0110357","title":"The Lion King","originalTitle":"The Lion King","year":1994,"runtime":89,"genres":["Animación","Aventura","Drama"],"certification":"Sin clasificación","overview":"Lion prince Simba and his father are targeted by his bitter uncle, who wants to ascend the throne himself.","cast":["Matthew Broderick","Jeremy Irons","James Earl Jones"],"poster":"https://images.metahub.space/poster/small/tt0110357/img","language":"No disponible","trailer":"https://www.youtube.com/watch?v=UgjEj5mXLlk"}'::jsonb) ON CONFLICT(id) DO UPDATE SET titulo=EXCLUDED.titulo, metadatos=EXCLUDED.metadatos, fecha_actualizacion=now();
INSERT INTO club.peliculas(id,titulo,metadatos) VALUES ('tt0266543','Finding Nemo','{"id":"tt0266543","title":"Finding Nemo","originalTitle":"Finding Nemo","year":2003,"runtime":100,"genres":["Animación","Aventura","Comedia"],"certification":"Sin clasificación","overview":"After his son is captured in the Great Barrier Reef and taken to Sydney, a timid clownfish sets out on a journey to bring him home.","cast":["Albert Brooks","Ellen DeGeneres","Alexander Gould"],"poster":"https://images.metahub.space/poster/small/tt0266543/img","language":"No disponible","trailer":"https://www.youtube.com/watch?v=ZS_8btMjx2U"}'::jsonb) ON CONFLICT(id) DO UPDATE SET titulo=EXCLUDED.titulo, metadatos=EXCLUDED.metadatos, fecha_actualizacion=now();
INSERT INTO club.peliculas(id,titulo,metadatos) VALUES ('tt2096673','Inside Out','{"id":"tt2096673","title":"Inside Out","originalTitle":"Inside Out","year":2015,"runtime":95,"genres":["Animación","Aventura","Comedia"],"certification":"Sin clasificación","overview":"After a young girl is uprooted from her Midwest life and moved to San Francisco, her emotions conflict on how best to navigate her new reality.","cast":["Amy Poehler","Bill Hader","Lewis Black"],"poster":"https://images.metahub.space/poster/small/tt2096673/img","language":"No disponible","trailer":"https://www.youtube.com/watch?v=1HFv47QHWJU"}'::jsonb) ON CONFLICT(id) DO UPDATE SET titulo=EXCLUDED.titulo, metadatos=EXCLUDED.metadatos, fecha_actualizacion=now();
INSERT INTO club.peliculas(id,titulo,metadatos) VALUES ('tt0088763','Back to the Future','{"id":"tt0088763","title":"Back to the Future","originalTitle":"Back to the Future","year":1985,"runtime":116,"genres":["Aventura","Comedia","Ciencia ficción"],"certification":"Sin clasificación","overview":"Marty McFly, a 17-year-old high school student, is accidentally sent 30 years into the past in a time-traveling DeLorean invented by his close friend, the maverick scientist Doc Brown.","cast":["Michael J. Fox","Christopher Lloyd","Lea Thompson"],"poster":"https://images.metahub.space/poster/small/tt0088763/img","language":"No disponible","trailer":"https://www.youtube.com/watch?v=ez6WQ7IX72U"}'::jsonb) ON CONFLICT(id) DO UPDATE SET titulo=EXCLUDED.titulo, metadatos=EXCLUDED.metadatos, fecha_actualizacion=now();
COMMIT;
