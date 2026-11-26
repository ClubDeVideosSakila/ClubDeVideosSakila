# Cargar Sakila en PostgreSQL

El proyecto incluye una aplicación Vue, un servidor Node.js y una base PostgreSQL. La contraseña de PostgreSQL se configura únicamente en `.env`, nunca en el HTML ni en el JavaScript del navegador.

Las tablas, columnas, índices y vistas están en español: `socios`, `sesiones`, `peliculas`, `carrito`, `favoritos`, `alquileres`, `disponibilidad` y `devoluciones_pendientes`. Los identificadores no usan tildes para facilitar las consultas. Los datos JSON de Cinemeta conservan el formato original de la API; sus títulos y sinopsis pueden estar en inglés.

## Si ya cargaste la versión anterior

Abre Query Tool sobre tu base `sakila_club` y ejecuta `migrar-a-espanol.sql`. Renombra la estructura existente sin borrar socios, contraseñas, sesiones, favoritos, carrito ni alquileres. Después reinicia el servidor Node.js para usar las consultas actualizadas. No vuelvas a ejecutar `crear-base.sql` si la base ya existe.

`sakila.sql` también incorpora esta migración al inicio, por lo que sirve tanto para instalaciones nuevas como para actualizar la versión anterior. La migración se detiene si encuentra simultáneamente una tabla antigua y su equivalente en español, para evitar mezclar datos. Se comprobó la conservación de un socio, su carrito y las 24 películas en una base de pruebas aislada.

## Opción A: pgAdmin 4

1. Conéctate a tu servidor PostgreSQL y abre **Query Tool** sobre la base `postgres`.
2. Abre `crear-base.sql` y ejecuta su única sentencia, con autocommit activo. Si ya existe `sakila_club`, utiliza esa base y omite este paso. No borres bases existentes.
3. Actualiza el árbol de bases. Abre **Query Tool** sobre **sakila_club**, no sobre `postgres`.
4. Abre `sakila.sql` con el botón de abrir archivo y ejecuta todo el contenido. Crea el esquema `club`, seis tablas, índices, dos vistas y las 24 películas de la API. No incluye socios ni contraseñas predeterminadas.
5. Comprueba la carga:

```sql
SELECT count(*) FROM club.peliculas;
SELECT * FROM club.disponibilidad ORDER BY titulo;
```

La primera consulta debe devolver 24 en una base nueva. `sakila.sql` se puede ejecutar de nuevo: actualiza las fichas iniciales sin borrar socios, alquileres ni cambios de existencias. No es un sistema de migraciones para futuras versiones del esquema.

## Conectar la aplicación

Desde la carpeta `ClubDeVideosSakila`:

```powershell
npm ci
Copy-Item .env.example .env
```

Edita `.env` y sustituye `TU_PASSWORD` por tu contraseña de PostgreSQL. Ajusta el usuario, puerto o servidor si tu instalación utiliza otros valores. Si la contraseña incluye `@`, `:`, `/`, `#` o `%`, utiliza codificación URL para esos caracteres en `DATABASE_URL`.

```dotenv
DATABASE_URL=postgresql://postgres:TU_PASSWORD@localhost:5432/sakila_club
PORT=8765
HOST=127.0.0.1
APP_ORIGIN=http://127.0.0.1:8765
COOKIE_SECURE=false
```

```powershell
npm start
```

Abre **http://127.0.0.1:8765** exactamente como figura en `APP_ORIGIN`. Entra en **Entrar al club → Crear cuenta**. El formulario crea un socio real en PostgreSQL; el carrito y los favoritos de invitado se incorporan únicamente si pulsas **Incorporar mi selección**. Sus alquileres de demostración no se importan.

Live Server sirve para el modo invitado; las cuentas necesitan `npm start`. Si falta `.env`, la aplicación funciona como demostración local y lo indica. No se guarda actividad de cuentas en localStorage. `.env` está excluido de Git.

## Opción B: consola

Si tienes `psql` en PATH:

```powershell
psql -U postgres -d postgres -v ON_ERROR_STOP=1 -f database/crear-base.sql
psql -U postgres -d sakila_club -v ON_ERROR_STOP=1 -f database/sakila.sql
```

En tu instalación también puedes usar `C:\Program Files\PostgreSQL\18\bin\psql.exe`. La herramienta solicitará la contraseña. Alternativamente, después de crear la base y configurar `.env`, `npm run db:init` carga el esquema y las películas.

## Modelo de datos

```mermaid
erDiagram
    socios ||--o{ sesiones : tiene
    socios ||--o{ carrito : selecciona
    socios ||--o{ favoritos : guarda
    socios ||--o{ alquileres : alquila
    peliculas ||--o{ carrito : integra
    peliculas ||--o{ favoritos : aparece
    peliculas ||--o{ alquileres : registra
```

| Tabla / vista | Contenido |
| --- | --- |
| `club.socios` | Socios, correo único y hash scrypt con sal de la contraseña. |
| `club.sesiones` | Hash de la sesión y vencimiento a los siete días. |
| `club.peliculas` | Identificador IMDb, título, metadatos JSONB de Cinemeta y existencias. |
| `club.carrito` | Películas y días seleccionados por socio. |
| `club.favoritos` | Relación entre socio y película sin duplicados. |
| `club.alquileres` | Préstamos, tarifas históricas, fechas, devoluciones y multas en centavos. |
| `club.disponibilidad` | Existencias menos préstamos activos. |
| `club.devoluciones_pendientes` | Préstamos pendientes y multa calculada a la fecha de Bolivia. |

Los metadatos variables de la API (reparto, géneros y enlaces) se conservan en JSONB. Las relaciones del negocio, las fechas, los importes y la disponibilidad son columnas y tablas con claves y restricciones.

## Consultas útiles en pgAdmin

```sql
SELECT id, nombre, correo, fecha_creacion FROM club.socios ORDER BY fecha_creacion DESC;
SELECT * FROM club.devoluciones_pendientes ORDER BY fecha_vencimiento;
SELECT * FROM club.disponibilidad WHERE disponibles = 0;
SELECT r.id, u.nombre, m.titulo, r.total_centavos / 100.0 AS alquiler_bs,
       r.fecha_inicio, r.fecha_vencimiento, r.fecha_devolucion,
       r.multa_centavos / 100.0 AS multa_bs
FROM club.alquileres r
JOIN club.socios u ON u.id = r.socio_id
JOIN club.peliculas m ON m.id = r.pelicula_id
ORDER BY r.fecha_creacion DESC;
```

Cada película comienza con cinco ejemplares. Para cambiar existencias, mantén como mínimo la cantidad que esté prestada. Ejemplo para diez copias:

```sql
UPDATE club.peliculas SET ejemplares = 10 WHERE id = 'tt0111161';
```

Los precios iniciales son Bs 10 por día y Bs 5 por día de retraso; se fijan en `js/domain.js` y el servidor los verifica. Las reservas guardan las tarifas aplicadas, para que las devoluciones mantengan su tarifa histórica. Las multas y los cobros son una simulación académica.

## Respaldo y operación

En pgAdmin, usa **Backup** sobre `sakila_club` para obtener un respaldo completo de tus socios y alquileres. El archivo entregado `sakila.sql` es un inicializador, no una copia de tus datos posteriores.

Para publicar fuera de tu equipo se requiere HTTPS, `COOKIE_SECURE=true`, el origen público correcto y un usuario PostgreSQL de permisos limitados. No expongas el puerto de PostgreSQL a Internet. El proyecto no incluye verificación de correo, recuperación de contraseñas por email, pasarela de pagos ni distribución de películas completas.

## Validación

Se ejecutó el esquema y las pruebas de integración contra PostgreSQL 18.6 en una instancia temporal aislada. Incluyen dos reservas simultáneas para un ejemplar, reversión de carritos parcialmente agotados, aislamiento entre socios, devolución idempotente y el recorrido Vue → servidor → PostgreSQL.

Para repetir las pruebas de integración crea una base **exclusiva de pruebas** cuyo nombre termine en `_test`:

```powershell
$env:TEST_DATABASE_URL='postgresql://TU_USUARIO:TU_PASSWORD@localhost:5432/sakila_test'
npm test
```

Las pruebas insertan datos ficticios en esa base y no los eliminan. No apuntes a una base de trabajo. Sin esa variable, se ejecutan las pruebas locales y se omite la suite PostgreSQL.

Las consultas usan parámetros y las transacciones mantienen el mismo cliente, como indica la [documentación de node-postgres](https://node-postgres.com/features/transactions). La creación de la base se entrega aparte porque [PostgreSQL no permite `CREATE DATABASE` dentro de una transacción](https://www.postgresql.org/docs/18/sql-createdatabase.html).
