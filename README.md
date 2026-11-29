# Club de Videos Sakila

Aplicación de alquiler de películas con Vue, Node.js y PostgreSQL. Los socios pueden buscar películas, guardar favoritos, reservar ejemplares, devolverlos y consultar su historial. El administrador también puede agregar títulos, retirarlos, restaurarlos y ver las estadísticas globales del club.

## Iniciar en Windows

Necesitas PostgreSQL, npm y Node.js 22.22.2+, 24.15.0+ o 26+. Ejecuta los comandos en la carpeta que contiene `package.json`.

1. **Prepara la base.** Si ya tienes `sakila_club`, utiliza esa base. Para una instalación nueva, ejecuta `database/crear-base.sql` en pgAdmin, conectado a la base `postgres`.
2. **Instala las dependencias** con `npm ci`. Si todavía no tienes un archivo `.env`, ejecuta `Copy-Item .env.example .env`. Edita `DATABASE_URL` con el usuario, la contraseña y la dirección de tu PostgreSQL.
3. **Inicializa o actualiza la base** con `npm run db:init`. Este comando importa las 24 películas iniciales y conserva las cuentas, los préstamos y los títulos que ya hayas retirado.
4. **Crea tu administrador** con `npm run admin:crear -- admin@ejemplo.com`. Sustituye el ejemplo por un correo libre. Guarda la contraseña aleatoria que aparece en la terminal. Usa esas credenciales en el formulario de inicio de sesión.
5. **Arranca la aplicación** con `npm start`. Abre **http://127.0.0.1:8765**. Si cambias la dirección o el puerto, ajusta también `APP_ORIGIN` en `.env`.

## Usar las cuentas

En **Iniciar sesión → Crear cuenta**, los visitantes eligen su nombre, correo y contraseña. El registro público crea cuentas de socio. El carrito, los favoritos y los alquileres de cada socio se guardan en PostgreSQL. Las sesiones duran siete días y se revocan al cerrarlas.

Al entrar con la cuenta administrativa aparece **Administración**. Para agregar una película, introduce el título, el identificador IMDb y el número de ejemplares. El año, los géneros, el cartel y la sinopsis son opcionales. Desde el inventario puedes retirar una película con confirmación y restaurarla más adelante. Al retirarla, desaparece del catálogo, los carritos y los favoritos de socios. El historial y las devoluciones siguen disponibles.

El panel resume las cuentas registradas, títulos activos, alquileres totales, préstamos pendientes, devoluciones y multas simuladas. Pulsa **Actualizar** para ver los cambios de otros socios. Las pruebas de invitados que se guardan en su propio navegador quedan fuera de estas cifras.

## Carpetas

| Carpeta | Contenido |
| --- | --- |
| `vue/` | Aplicación Vue, plantillas, JavaScript del navegador, CSS, imágenes y copia local de Vue. |
| `json/` | Catálogo inicial en `catalogo.json`, con las 24 fichas originales. |
| `server/` | API JSON, autenticación, comprobación de roles y operaciones de catálogo y alquiler. |
| `database/` | Esquema, migraciones y guía para pgAdmin. |
| `scripts/` | Inicialización de PostgreSQL y creación de administradores. |
| `tests/` | Pruebas del dominio, el servidor y la interfaz Vue. |

Vue consulta la API del mismo servidor. Después de inicializar la base, los cambios del administrador se guardan en PostgreSQL. El ZIP de datos para pgAdmin incluye una copia autónoma del catálogo para instalaciones manuales.

## Modo invitado y alquileres

Puedes explorar el catálogo con `npm start` sin configurar la base. En ese modo, el carrito, las reservas y los favoritos se guardan en el navegador. Para usar las cuentas y la administración, configura PostgreSQL siguiendo los pasos anteriores. Para abrir la versión estática en Live Server, ejecuta antes `npm run build` y sirve la carpeta `dist/`. Para editar los componentes con recarga rápida, usa `npm start` en una terminal y `npm run dev:vue` en otra. Abre `http://127.0.0.1:5173`.

El alquiler simulado cuesta Bs 10 por día, con plazos de 1 a 30 días. La multa simulada es de Bs 5 por día de retraso según el calendario de Bolivia. Las fichas iniciales proceden de Cinemeta. Los carteles, los tráileres, la biblioteca de comprobantes PDF y el servicio de correo requieren acceso a sus respectivos servicios.

## Verificación

Ejecuta `npm test` tras instalar las dependencias. Para incluir las pruebas con PostgreSQL, configura `TEST_DATABASE_URL` con una base de pruebas exclusiva cuyo nombre termine en `_test`. La suite crea cuentas, títulos y alquileres de prueba en esa base.

La [guía de PostgreSQL](database/LEEME.md) detalla la instalación y las tablas. La [guía de EmailJS](database/CORREO-ALQUILERES.md) explica cómo configurar las confirmaciones por correo.

Para cambiar la contraseña desde la terminal, ejecuta `npm run cuenta:clave -- tu-correo@ejemplo.com`. Introduce la contraseña actual y la nueva cuando se soliciten.
