# Club de Videos Sakila

Aplicación de alquiler de películas con componentes Vue de un solo archivo (.vue), Vite, Node.js y PostgreSQL. Los socios pueden buscar películas, guardar favoritos, reservar ejemplares, devolverlos y consultar su historial. El administrador también puede agregar títulos, retirarlos, restaurarlos y ver las estadísticas globales del club.

## Publicación desde redes distintas

La versión distribuida publica Vue en GitHub Pages, la API en Render y PostgreSQL en Supabase. Sigue [la guía de configuración y migración](docs/publicacion.md) y el [contrato de acceso](docs/contrato-pages.md).

## Entrega de Tecnologías Web I

Consulta el [perfil académico en PDF](docs/perfil/Perfil-Sakila.pdf), los [tres diagramas C4](docs/c4/README.md), el [prototipo para Figma](docs/figma/README.md) y los [resultados y pruebas de calidad](docs/sqa/README.md). Registra los enlaces públicos verificados de Pages y Figma en esta sección y en [los datos del perfil](docs/perfil/datos.json).

La [guía técnica del equipo](docs/guia-tecnica-sakila.md) explica el inicio local y por Wi-Fi, los componentes Vue y el recorrido desde el formulario hasta PostgreSQL.

## Iniciar en Windows

Necesitas PostgreSQL, npm y Node.js 22.22.2+, 24.15.0+ o 26+. Ejecuta los comandos en la carpeta que contiene `package.json`.

1. **Prepara la base.** Si ya tienes `sakila_club`, utiliza esa base. Para una instalación nueva, ejecuta `database/crear-base.sql` en pgAdmin, conectado a la base `postgres`.
2. **Instala las dependencias** con `npm ci`. Si todavía no tienes un archivo `.env`, ejecuta `Copy-Item .env.example .env`. Edita `DATABASE_URL` con el usuario, la contraseña y la dirección de tu PostgreSQL.
3. **Inicializa o actualiza la base** con `npm run db:init`. Este comando importa las 24 películas iniciales y conserva las cuentas, los préstamos y los títulos que ya hayas retirado.
4. **Crea tu administrador** con `npm run admin:crear -- admin@ejemplo.com`. Sustituye el ejemplo por un correo libre. Guarda la contraseña aleatoria que aparece en la terminal. Usa esas credenciales en el formulario de inicio de sesión.
5. **Arranca la aplicación** con `npm start`. Abre **http://127.0.0.1:8765**. Si cambias la dirección o el puerto, ajusta también `APP_ORIGIN` en `.env`.

## Usar las cuentas

En **Iniciar sesión → Crear cuenta**, los visitantes eligen su nombre, correo y contraseña. El registro público crea cuentas de socio. El carrito, los favoritos y los alquileres de cada socio se guardan en PostgreSQL. Las sesiones duran siete días y se revocan al cerrarlas.

Al entrar con la cuenta administrativa aparece **Administración**. Para agregar una película, introduce el título, el identificador IMDb y el número de ejemplares. Pulsa **Buscar en Cinemeta** para obtener título, año, géneros, cartel y sinopsis. Puedes corregir los datos o escribirlos manualmente. Desde **Editar** también puedes ajustar los ejemplares de una película existente. El total debe cubrir los préstamos activos. Desde el inventario puedes retirar una película con confirmación y restaurarla más adelante. Al retirarla, desaparece del catálogo, los carritos y los favoritos de socios. El historial y las devoluciones siguen disponibles.

El panel resume las cuentas registradas, títulos activos, alquileres totales, préstamos pendientes, devoluciones y multas simuladas. Pulsa **Actualizar** para ver los cambios de otros socios. Las pruebas de invitados que se guardan en su propio navegador quedan fuera de estas cifras.

## Carpetas

| Carpeta | Contenido |
| --- | --- |
| `vue/` | Aplicación Vue. Las nueve pantallas están en `src/views/`, los componentes en `src/components/` y la lógica compartida en `src/composables/`. |
| `shared/` | Reglas de alquiler y cliente de Cinemeta usados por Node y Vue. |
| `json/` | Catálogo inicial en `catalogo.json`, con las 24 fichas originales. |
| `server/` | API JSON, autenticación, comprobación de roles y operaciones de catálogo y alquiler. |
| `database/` | Esquema, migraciones y guía para pgAdmin. |
| `scripts/` | Inicialización de PostgreSQL y creación de administradores. |
| `tests/` | Pruebas del dominio, el servidor y la interfaz Vue. |

Vue consulta la API del mismo servidor. Después de inicializar la base, los cambios del administrador se guardan en PostgreSQL. El ZIP de datos para pgAdmin incluye una copia autónoma del catálogo para instalaciones manuales.

## Compartir la misma base de datos

Publica la API Node y el frontend compilado en un mismo servicio. Configura en ese servicio `DATABASE_URL` con la dirección de PostgreSQL que facilite el alojamiento, `HOST=0.0.0.0`, `APP_ORIGIN` con el origen HTTPS público exacto y `COOKIE_SECURE=true`. El proceso usa `PORT` del alojamiento. Compila con `npm ci` y `npm run build` durante la instalación y arranca con `npm run serve`. Para trabajar en tu equipo, `npm start` compila y arranca en un paso.

En una base nueva ejecuta `npm run db:init` y `npm run admin:crear -- tu-correo@ejemplo.com` en el entorno conectado a esa base. Si el servidor ya tiene cuentas y películas personalizadas, migra un respaldo como indica la guía de PostgreSQL. Comparte el enlace de la aplicación. Comprueba desde otro equipo que un socio puede ver el título recién publicado por el administrador.

Para compartir solo en una Wi-Fi privada, usa `HOST=0.0.0.0`, `APP_ORIGIN=http://IP-DE-TU-EQUIPO:8765` y `COOKIE_SECURE=false` para HTTP. Todos los navegadores deben visitar esa misma dirección. PostgreSQL puede seguir escuchando solo en el equipo del servidor.

Los contratos del servidor se encuentran en [docs/api.md](docs/api.md). El cambio de clave está disponible en **Mi cuenta → Cambiar contraseña**.

## Modo invitado, cuentas y alquileres

Sakila tiene tres formas de uso, según si necesitas probar rápido, conservar una cuenta propia o administrar el catálogo.

| Modo | Para qué sirve | Persistencia |
| --- | --- | --- |
| Invitado | Explorar el catálogo, armar un carrito, guardar favoritos y crear alquileres de prueba. | Datos locales del navegador mediante `localStorage`. No requiere iniciar sesión ni PostgreSQL. |
| Socio | Conservar información de una cuenta real dentro del club y trabajar desde varios equipos. | Sesión y datos en PostgreSQL. |
| Administrador | Gestionar el catálogo y consultar estadísticas globales además de usar todas las funciones de socio. | Sesión, inventario, cuentas y alquileres en PostgreSQL. |

### Modo invitado

Ejecuta `npm start` sin configurar `DATABASE_URL` para abrir el catálogo en modo invitado en `http://127.0.0.1:8765`. Mientras permanezcan disponibles los datos locales del navegador, el carrito, los favoritos y el historial de alquileres se conservan al recargar la página. Si se limpia el almacenamiento del navegador o se bloquea `localStorage`, esos datos pueden eliminarse o solo existir durante la sesión actual.

Los invitados pueden:

- Buscar películas y abrir sus fichas.
- Añadir títulos al carrito y modificar la duración.
- Marcar películas como favoritas.
- Confirmar alquileres simulados.
- Devolverlos y consultar el comprobante PDF.

Al iniciar sesión o crear una cuenta, puedes incorporar desde **Mi cuenta** el carrito y los favoritos que hayas preparado como invitado. Los alquileres de demostración locales no se importan; los alquileres reales se generan desde la cuenta conectada.

### Cuenta de socio

En **Iniciar sesión → Crear cuenta**, introduce tu nombre, correo y una contraseña de 10 a 128 caracteres. El registro público siempre crea una cuenta con rol de socio.

Una cuenta de socio permite guardar favoritos y el carrito en el servidor, confirmar alquileres, devolverlos, ver el historial y cambiar la contraseña desde **Mi cuenta → Cambiar contraseña**. Las sesiones duran siete días y se cierran al pulsar **Cerrar sesión** o al cambiar la contraseña.

El alquiler simulado cuesta **Bs 10 por día**, con plazos de **1 a 30 días**. Al confirmar el carrito se crea una reserva por cada título. Una misma película no puede tener dos préstamos activos para el mismo socio. La devolución registra la fecha real y calcula una **multa simulada de Bs 5 por día de retraso** según el calendario de Bolivia.

### Cuenta de administrador

Una cuenta administrativa se crea desde la terminal con `npm run admin:crear -- correo@ejemplo.com`. El comando crea un administrador con un correo libre y genera una contraseña aleatoria. Si ese correo ya pertenece a un socio, solicita otro. Los registros públicos no pueden elegir este rol.

El enlace **Administración** aparece al iniciar sesión como administrador. Desde allí puedes:

- Buscar una película en Cinemeta por su identificador IMDb.
- Agregar un título nuevo y establecer el número de ejemplares.
- Editar los datos y el inventario de una ficha existente.
- Retirar una película del catálogo o restaurarla más adelante.
- Revisar cuentas registradas, títulos activos, alquileres totales, préstamos pendientes, devoluciones y multas simuladas.
- Actualizar el panel para visualizar cambios realizados por otros socios.

Al retirar una película, desaparece del catálogo, los carritos y los favoritos; el historial de alquileres se conserva. El total de ejemplares debe cubrir todos los préstamos activos.

Las fichas iniciales proceden de Cinemeta. Los carteles, tráileres y confirmaciones por correo requieren sus respectivos servicios externos. La aplicación genera el comprobante PDF en el navegador. Los cobros son simulados.

Para abrir la versión estática en Live Server, ejecuta `npm run build` y sirve la carpeta `dist/`. Para trabajar con recarga rápida, usa `npm start` en una terminal y `npm run dev:vue` en otra; después abre `http://127.0.0.1:5173`.

## Verificación

Ejecuta `npm test` tras instalar las dependencias. Para incluir las pruebas con PostgreSQL, configura `TEST_DATABASE_URL` con una base de pruebas exclusiva cuyo nombre termine en `_test`. La suite crea cuentas, títulos y alquileres de prueba en esa base.

La [guía de PostgreSQL](database/LEEME.md) detalla la instalación y las tablas. La [guía de EmailJS](database/CORREO-ALQUILERES.md) explica cómo configurar las confirmaciones por correo.

Para cambiar la contraseña desde la terminal, ejecuta `npm run cuenta:clave -- tu-correo@ejemplo.com`. Introduce la contraseña actual y la nueva cuando se soliciten.

## Demo temporal

Ejecuta `npm run demo` y abre `http://127.0.0.1:8766/#/cuenta`.

La demo utiliza PGlite, una base PostgreSQL compatible almacenada solamente en memoria. No modifica ni necesita tu base principal. Incluye dos cuentas preconfiguradas que comparten esta contraseña:

| Cuenta | Correo | Rol |
| --- | --- | --- |
| Administrador demo | `admin@sakila.test` | Administrador |
| Socio demo | `socio@sakila.test` | Socio |
| Contraseña común | `SakilaDemo123` | 13 caracteres |

En **Tu cuenta** puedes elegir **Probar como administrador** o **Probar como socio**. Los botones rellenan las credenciales y realizan el inicio de sesión. La cuenta de socio inicia con dos alquileres de ejemplo, uno de ellos ya devuelto.

Los cambios realizados en inventario, cuentas y alquileres duran únicamente mientras el proceso `npm run demo` esté abierto. Al cerrarlo con `Ctrl+C`, PGlite se elimina y la siguiente ejecución vuelve a cargar las cuentas y datos de ejemplo originales. EmailJS está desactivado en esta demo. Para conservar información real, usa `npm start` y configura `DATABASE_URL` con PostgreSQL.
## Equipo de Desarrollo (SIS-214 - UCB)

* Alejandro Uscamayta Apaza
* Esteban Javier Santiesteban Flores
* Joaquín Oscar Chávez Rivamontán
* Sergio Carlos Eithan Acho Sullcata
* Santos Luis Mamani Apaza