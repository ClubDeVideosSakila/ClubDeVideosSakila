# Guía técnica y de inicio — Club de Videos Sakila

Esta guía explica cómo iniciar el videoclub desde una computadora con dos sesiones o compartirlo en red Wi-Fi, y detalla qué ocurre en el código desde que se pulsa un botón hasta que el cambio se guarda en PostgreSQL.

Para el acceso desde redes diferentes, sigue la [publicación de Vue en Pages con la API en Render y PostgreSQL en Supabase](publicacion.md). El [contrato de acceso](contrato-pages.md) explica cómo el formulario alojado en la API devuelve la sesión a la pestaña de Pages.

## Contenido

1. [Iniciar en tu computadora](#1-iniciar-en-tu-computadora)
2. [Abrir Sakila en la misma red Wi-Fi](#2-abrir-sakila-en-la-misma-red-wi-fi)
3. [Cómo se forma una pantalla](#3-cómo-se-forma-una-pantalla)
4. [Cómo leer los componentes de Vue](#4-cómo-leer-los-componentes-de-vue)
5. [Frameworks y bibliotecas](#5-frameworks-y-bibliotecas)
6. [Del botón a la base de datos](#6-del-botón-a-la-base-de-datos)


---

## 1. Iniciar en tu computadora

### Preparación e inicio

1. Entra a la carpeta `ClubDeVideosSakila` (donde están `package.json` y `.env`), escribe `powershell` en la barra de direcciones y pulsa Enter.
2. En una copia recién descargada o si cambió `package-lock.json`, instala las dependencias con conexión a internet:

```powershell
npm.cmd ci
```

3. Si el servidor ya está encendido y deseas cambiar de modo, detenlo con `Ctrl + C`. Luego ejecuta el siguiente bloque en PowerShell y deja la ventana abierta durante la presentación:

```powershell
$env:HOST = '127.0.0.1'
$env:PORT = '8765'
$env:APP_ORIGIN = 'http://127.0.0.1:8765'
$env:COOKIE_SECURE = 'false'
npm.cmd start
```

### Abrir dos sesiones para la presentación

* **Administrador:** Abre `http://127.0.0.1:8765/#/cuenta` en una ventana normal, inicia sesión con el correo y la contraseña del administrador que creaste y en **Mi cuenta** pulsa **Administrar el club**.
* **Socio:** En Chrome o Edge abre una ventana privada (`Ctrl + Mayús + N`), entra a `http://127.0.0.1:8765/#/cuenta` e inicia sesión con un socio o pulsa **Crear cuenta**.

Con PostgreSQL activo en la PC se pueden mostrar cuentas, inventario, alquileres y estadísticas sin internet. Las consultas nuevas a Cinemeta y recursos externos (carteles o tráileres) sí dependen de la conexión.



---

## 2. Abrir Sakila en la misma red Wi-Fi

La computadora ejecuta Sakila y PostgreSQL; el celular solo necesita un navegador conectado a la misma red Wi-Fi privada.

### Obtener la dirección IPv4

Ejecuta en PowerShell y copia la **Dirección IPv4** del adaptador de LAN inalámbrica Wi-Fi (por ejemplo, `192.168.0.3`):

```powershell
ipconfig
```

### Iniciar el servidor para la red local

Detén el servidor anterior con `Ctrl + C` y ejecuta estas líneas en PowerShell. Cuando `Read-Host` lo pida, escribe solo tu IPv4 y pulsa Enter:

```powershell
$ipSakila = Read-Host 'Escribe la IPv4 del Wi-Fi'
$env:HOST = '0.0.0.0'
$env:PORT = '8765'
$env:APP_ORIGIN = 'http://' + $ipSakila + ':8765'
$env:COOKIE_SECURE = 'false'
npm.cmd start
```

Abre `http://<TU_IPV4>:8765/#/cuenta` tanto en la PC como en el celular. Los ajustes duran mientras esa terminal siga abierta y `DATABASE_URL` conserva la conexión local a PostgreSQL.

### Comprobación y solución de errores

* **Datos compartidos:** Como administrador en la PC revisa **Cuentas registradas**, crea un socio desde el celular y pulsa **Actualizar** en la PC; el contador debe subir en uno.
* **Abre en la PC pero falla en el celular:** Verifica que ambos usen la misma Wi-Fi y la misma URL, revisa permisos de Node.js en el firewall de Windows para red privada y ten en cuenta que redes institucionales pueden aislar dispositivos.
* **Error «Origen de solicitud no permitido»:** Abre exactamente la dirección configurada en `APP_ORIGIN` y reinicia el servidor si cambias esta variable.



---

## 3. Cómo se forma una pantalla

Al ejecutar `npm.cmd start`, npm lanza primero la compilación con Vite leyendo `vue/index.html` y los componentes para escribir la salida lista en `dist/`. Luego arranca `server/start.cjs` para servir la página junto con la API.

### Flujo inicial

* `index.html` en la raíz redirige a `dist/index.html`.
* `vue/index.html` carga las hojas de estilo, crea el contenedor `id="app"` e importa `vue/src/main.ts`.
* `vue/src/main.ts` ejecuta `mountClub()`, que monta `App.vue` dentro del contenedor.

### Mapa de archivos y extensiones

| Archivo / Extensión | Qué hace en Sakila |
| :--- | :--- |
| `App.vue` | Componente principal: mantiene cabecera y pie, comparte el estado del club y elige la vista según la ruta. |
| `.html` y `.vue` | HTML define estructura; un `.vue` combina `<template>`, lógica `<script setup>` y estilos (agrupados en `vue/css/`). |
| `.css` | Da estilo visual; `styles.css` agrupa variables, base, distribución, componentes, animaciones, administración y club. |
| `.js` y `.ts` | JavaScript ejecuta la lógica y TypeScript añade tipado en desarrollo (ej. interfaz `Pelicula` en `vue/src/api/tipos.ts`). |
| `.cjs` y `.mjs` | Módulos JS: CommonJS (`.cjs`) en el servidor (`require` / `module.exports`) y módulos compartidos (`.mjs`) reutilizables. |
| `.json` y `.sql` | JSON almacena datos y respuestas de API (catálogo inicial); SQL define tablas y consultas en PostgreSQL. |

El proyecto utiliza **JavaScript/TypeScript** (no Java). Para cambiar colores globales edita `vue/css/variables.css`; para editar la pantalla de cuenta abre `vue/src/views/CuentaView.vue`.



---

## 4. Cómo leer los componentes de Vue

Cada vista representa una pantalla y reutiliza componentes compartidos; tanto el catálogo como favoritos usan `TarjetaPelicula.vue`, por lo que un ajuste ahí se refleja en ambos lugares.

### Ejemplo en `FormularioPelicula.vue`

En `vue/src/components/FormularioPelicula.vue`:

```html
<input id="alta-titulo-pelicula" v-model.trim="form.title" maxlength="300" required>
```

* `v-model.trim` sincroniza el campo con `form.title` y quita espacios de los extremos.
* `@click="buscar"` ejecuta `buscar()` al pulsar **Buscar en Cinemeta** para autocompletar la ficha.
* `@submit.prevent` evita recargar la página y emite el evento `guardar` para que la vista de administración cree o actualice la película.

### Dónde encontrar cada parte en `vue/src/`

| Ubicación | Qué encontrarás |
| :--- | :--- |
| `views/` | Las 9 pantallas: Inicio, Catálogo, Ficha, Carrito, Mi club, Administración, Favoritos, Ayuda y Cuenta. |
| `components/` | Marco común (`CabeceraClub`, `PieClub`) y piezas reutilizables (`TarjetaPelicula`, `FormularioPelicula`, `CambioClave`). |
| `router/index.ts` | `readRoute()` lee la ruta tras `#` (como `#/cuenta`) para que `App.vue` muestre la vista correspondiente. |
| `composables/useClub.js` | `createClub()` reúne sesión, catálogo, filtros, carrito y acciones; `useClub()` da acceso al estado desde vistas y componentes. |
| `api/` y `stores/` | `api/club.js` envía peticiones `fetch`, `api/peliculas.ts` consulta fichas por ID y `stores/invitado.mjs` guarda el estado de invitado. |

> **Seguridad:** Ocultar menús en la vista es solo control visual; el servidor vuelve a comprobar el rol al recibir cada operación administrativa.



---

## 5. Frameworks y bibliotecas

`package.json` enumera dependencias y tareas, mientras que `package-lock.json` fija las versiones exactas que instala `npm ci`.

| Tecnología | Uso concreto en el proyecto |
| :--- | :--- |
| **Vue 3** | Framework de interfaz reactiva para tarjetas, formularios y contadores. |
| **Vite y `@vitejs/plugin-vue`** | Compilación y procesamiento de archivos `.vue`, TypeScript y CSS (`vite.config.mjs`). |
| **Node.js y npm** | Ejecución del servidor con `node:http` y gestión de scripts (`start`, `build`, `test`). |
| **PostgreSQL y `pg`** | Base de datos relacional y driver de conexiones, consultas y transacciones desde Node.js. |
| **`@electric-sql/pglite`** | Base temporal en memoria para `npm.cmd run demo` en el puerto `8766` (reinicia datos al cerrar). |
| **Cinemeta e IMDb** | API externa consultada por ID de IMDb (ej. `tt0107290`) y adaptada en `shared/cinemeta.mjs`. |
| **EmailJS y jsPDF** | Vite incluye ambas dependencias de npm. `vue/src/comprobantes.js` las carga al descargar un PDF o enviar un correo. El correo está desactivado en la demo. |
| **`node:test` y `jsdom`** | Ejecutor de pruebas nativo de Node y DOM simulado para montar y probar vistas Vue. |



---

## 6. Del botón a la base de datos

Un endpoint combina un método HTTP (`GET` para consultar y `POST` para enviar acciones) con una ruta descrita en `docs/api.md`.

### Flujo al agregar una película

1. **Buscar:** `FormularioPelicula.vue` llama a `buscarFicha()` en `vue/src/api/peliculas.ts` y envía `GET /api/admin/lookup/tt0107290`. Node comprueba el rol, consulta Cinemeta y devuelve una ficha editable.
2. **Guardar:** Al pulsar **Agregar al catálogo**, `changeCatalog()` envía `POST /api/admin/add`. `server/app.cjs` verifica sesión y permiso, y `addMovie()` en `server/catalog.cjs` valida los campos e inserta en `club.peliculas`.
3. **Ver resultado:** Al recargar el catálogo, el navegador solicita `GET /api/catalog` y recibe las películas activas desde PostgreSQL (`json/catalogo.json` provee las fichas iniciales cargadas por `db:init`).

### Otras operaciones principales

| Acción | Código y efecto |
| :--- | :--- |
| **Cuenta y contraseña** | `POST /api/register` crea un socio y `POST /api/login` abre sesión con cookie `HttpOnly`. En `server/credenciales.cjs`, `cambiarClave()` verifica la clave actual, guarda el nuevo hash con `scrypt` y revoca sesiones previas. |
| **Alquiler y devolución** | `server/repository.cjs` procesa `checkout` (comprueba stock y registra préstamo en transacción) y `returnRental` (fecha de devolución y multa si corresponde). `shared/domain.mjs` reúne reglas de días e importes. |
| **Edición y retirada** | `updateMovie()` protege ejemplares prestados; `setMovieActive()` retira o restaura títulos limpiando carritos y favoritos sin perder historial ni devoluciones pendientes. |
| **Estadísticas** | `GET /api/admin/dashboard` llama a `getDashboard()` para reunir inventario, cuentas, préstamos, devoluciones y multas. |

### Prueba de principio a fin

* **Verificación manual:** Edita una ficha como administrador, recarga el catálogo como socio, reserva un ejemplar, actualiza estadísticas, devuelve el préstamo y revisa nuevamente los contadores.
* **Pruebas automatizadas:** Ejecuta `npm.cmd test`. Las pruebas de integración requieren `TEST_DATABASE_URL` con una base exclusiva cuyo nombre termine en `_test`.
