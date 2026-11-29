# Cargar Sakila en PostgreSQL

El proyecto incluye una aplicación Vue, un servidor Node.js y una base PostgreSQL. La contraseña de PostgreSQL se configura únicamente en `.env`, nunca en el HTML ni en el JavaScript del navegador.

Las tablas, columnas, índices y vistas están en español: `socios`, `sesiones`, `peliculas`, `carrito`, `favoritos`, `alquileres`, `disponibilidad` y `devoluciones_pendientes`. Los identificadores no usan tildes para facilitar las consultas. Los datos JSON de Cinemeta conservan el formato original de la API; sus títulos y sinopsis pueden estar en inglés.

## Instalar o actualizar la base

1. En una instalación nueva, abre pgAdmin sobre la base `postgres` y ejecuta `database/crear-base.sql` con autocommit activo. Si ya tienes `sakila_club`, usa la base existente.
2. En PowerShell, desde la carpeta del proyecto que contiene `package.json`, ejecuta `npm ci`. Si todavía no tienes un archivo `.env`, copia la plantilla con `Copy-Item .env.example .env`.
3. Edita `DATABASE_URL` en `.env` para que apunte a tu base. Sustituye `TU_PASSWORD` por la contraseña de PostgreSQL. Codifica los caracteres especiales de la contraseña para su uso en una URL.
4. Ejecuta `npm run db:init`. Aplica el esquema, agrega los permisos a las cuentas existentes e importa los títulos iniciales de `json/catalogo.json`. Puedes repetirlo sin perder cuentas, alquileres ni cambios de catálogo.
5. Ejecuta `npm run admin:crear -- admin@ejemplo.com` con un correo que aún esté libre y guarda la contraseña que muestra la terminal. Las cuentas anteriores y las creadas desde la web tienen rol de socio por defecto.
6. Ejecuta `npm start` y abre **http://127.0.0.1:8765**. El servidor comprueba el origen de las solicitudes de escritura. Si utilizas otro puerto o dominio, actualiza `APP_ORIGIN`.

El archivo `database/sakila.sql` del proyecto contiene el esquema y la migración de tablas antiguas. El comando `db:init` también carga los datos del catálogo. Para instalar solo desde pgAdmin, el archivo `database/Sakila-PostgreSQL.zip` incluye una copia autónoma de `sakila.sql` con el catálogo inicial incorporado.

En una base nueva esta consulta devuelve 24 títulos activos después de la carga.

```sql
SELECT count(*) FROM club.peliculas WHERE activa;
```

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
| `club.socios` | Socios, rol, correo único y hash scrypt con sal de la contraseña. |
| `club.sesiones` | Hash de la sesión y vencimiento a los siete días. |
| `club.peliculas` | Identificador IMDb, título, metadatos JSONB, existencias y estado de publicación. |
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

Los precios iniciales son Bs 10 por día y Bs 5 por día de retraso; se fijan en `shared/domain.mjs` y el servidor los verifica. Las reservas guardan las tarifas aplicadas, para que las devoluciones mantengan su tarifa histórica. Las multas y los cobros son una simulación académica.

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

## Trasladar una instalación con datos

Con pgAdmin usa **Backup** en la base de origen (formato Custom). Crea una base de destino vacía y restaura el archivo mediante **Restore** con las credenciales del destino. Conserva una copia del respaldo. Si el proveedor usa otro propietario, configura la restauración sin propietario ni privilegios del servidor anterior. Comprueba el conteo de socios, películas y alquileres antes de apuntar `DATABASE_URL` al nuevo destino. Guarda esa URL en el entorno privado del servicio. El archivo `.env.example` solo contiene ejemplos.
