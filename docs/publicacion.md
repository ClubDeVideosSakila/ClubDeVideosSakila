# Publicar desde la rama main

## 1. Crear la base en Supabase

Crea un proyecto, elige región y guarda su contraseña en un gestor. En **Connect → Session pooler** copia la URI para PostgreSQL (puerto 5432, compatible con IPv4). Sustituye la contraseña por su valor codificado para URL. En las opciones de conexión de Supabase consulta el certificado de tu proyecto. Para el pooler usa TLS con verificación del servidor (por ejemplo, añade ?sslmode=verify-full a una URI sin parámetros, o &sslmode=verify-full si ya tiene otros). Cuando el cliente necesite una CA adicional, instala el certificado que indique el panel. En Node puedes indicar su ruta con NODE_EXTRA_CA_CERTS antes de ejecutar el proceso. La cadena de conexión va exclusivamente en el servidor. El navegador utiliza la API de Sakila. El esquema privado club queda fuera de los esquemas expuestos por la Data API.

**Si quieres conservar tus cuentas y películas**: en pgAdmin realiza un Backup de la base local en formato Custom seleccionando únicamente el esquema club, excluye datos de club.sesiones y restaura en la base nueva por el pooler con no-owner y no-privileges. Revisa en el destino el recuento de socios y películas. A continuación aplica db:init. El administrador conserva su contraseña. Evita restaurar sobre una base que ya tenga actividad.

Para hacer la transferencia con las herramientas de PostgreSQL, usa los valores de tu sección Connect. Este ejemplo supone PostgreSQL local en el puerto 5432 y una base de destino nueva. Pausa los cambios durante la copia, cierra la aplicación local y guarda el respaldo fuera del repositorio. Los comandos piden las contraseñas de origen y destino por separado. Si los ejecutables no están en el PATH, añade temporalmente la carpeta bin de tu instalación de PostgreSQL al PATH de PowerShell.

```powershell
$respaldoClub = Join-Path $env:TEMP ("sakila-club-" + (Get-Date -Format yyyyMMdd-HHmmss) + ".backup")
pg_dump -W -h localhost -p 5432 -U postgres -d sakila_club -Fc -n club --exclude-table-data=club.sesiones --exclude-table-data=club.sessions -f "$respaldoClub"
if ($LASTEXITCODE -ne 0) { throw 'No se completó el respaldo.' }
$hostPool = Read-Host 'Host del Session pooler que muestra Supabase'
$usuarioPool = Read-Host 'Usuario del Session pooler, normalmente postgres.REFERENCIA'
$env:PGSSLMODE = 'verify-full'
try {
  pg_restore -W -h $hostPool -p 5432 -U $usuarioPool -d postgres --no-owner --no-privileges --single-transaction --exit-on-error "$respaldoClub"
  if ($LASTEXITCODE -ne 0) { throw 'No se completó la restauración. Revisa el mensaje de PostgreSQL.' }
} finally { Remove-Item Env:PGSSLMODE }
```

Para pg_restore, si se requiere el certificado de la autoridad, usa PGSSLROOTCERT con la ruta de la CA de Supabase o el almacén que admita tu versión de libpq. En pgAdmin o el SQL Editor contrasta los recuentos en club.socios, club.peliculas y club.alquileres entre el origen y el destino. Conserva el respaldo en privado.

**Si partes de cero**: usa la misma inicialización y luego crea el administrador. En PowerShell, en la carpeta con package.json, ejecuta npm.cmd ci. Para evitar escribir la URI en el historial usa las líneas siguientes. La URI estará en la memoria de esa consola hasta el bloque finally.

```powershell
$secretoSakila = Read-Host 'URI PostgreSQL del Session pooler de Supabase' -AsSecureString
$env:DATABASE_URL = ([pscredential]::new('sakila', $secretoSakila)).GetNetworkCredential().Password
try {
  npm.cmd run db:init
  if ($LASTEXITCODE -ne 0) { throw 'Falló la inicialización. Revisa la conexión.' }
  $correoAdmin = Read-Host 'Base nueva: escribe el correo para crear el administrador. Si ya existe, pulsa Enter'
  if ($correoAdmin) {
    npm.cmd run admin:crear -- $correoAdmin
    if ($LASTEXITCODE -ne 0) { throw 'Revisa el alta del administrador.' }
  }
} finally {
  Remove-Item Env:DATABASE_URL
  Remove-Variable secretoSakila
}
```

Si creaste un administrador, guarda la contraseña aleatoria que imprimió la terminal. Al entrar por Pages podrás cambiarla en Cuenta. El registro público siempre crea un socio.

No publiques un respaldo con datos personales. La carpeta json/ contiene el catálogo semilla. Los cambios de usuarios y películas en producción se guardan en Supabase.

## 2. Crear la API Node en Render

New → Web Service → repositorio ClubDeVideosSakila → rama main → entorno Node. Directorio raíz vacío si package.json está en la raíz. Build Command: `npm ci --omit=dev`. Start Command: `npm run serve`. Node sirve la API y el formulario de acceso. En esta topología la página principal de Vue se sirve desde Pages. Configura como Health Check Path `/api/session`.

| Variable de Render | Valor |
|---|---|
| NODE_VERSION | 24.22.1 o una versión compatible con el README |
| HOST | 0.0.0.0 |
| APP_ORIGIN | https://TU-SERVICIO.onrender.com (URL real, sin barra final) |
| PAGES_URL | https://santosmamani14.github.io/ClubDeVideosSakila/ |
| COOKIE_SECURE | true |
| DATABASE_URL | URI privada del pooler de sesión del proyecto Supabase |

Render proporciona PORT. Si Render asigna otra URL al crear el servicio, actualiza APP_ORIGIN y vuelve a desplegar. Abre la ruta /api/session en la URL de la API y verifica configured:true. La API con cero usuarios sigue respondiendo. Si cambias el dominio del sitio, actualiza PAGES_URL incluyendo el subdirectorio y vuelve a desplegar.

## 3. Publicar el frontend en GitHub Pages

En GitHub, Settings → Pages → Build and deployment → Source → GitHub Actions. En Settings → Secrets and variables → Actions → Variables → New repository variable crea **VITE_API_ORIGIN** con la URL HTTPS real de Render, sin barra final ni /api. Esta variable es pública. Guarda las credenciales de la base solo en Render.

Integra la rama de los parches en main. Actions → Publicar Sakila en Pages genera dist y lo publica. Si ya hiciste el merge antes de configurar la variable, ejecuta Run workflow sobre main. Abre la URL indicada por el job deploy. Las rutas de la SPA usan #, por lo que se puede recargar una ficha dentro del subdirectorio. Los cambios de URL de la API requieren repetir la compilación.

En EmailJS revisa la lista de orígenes permitidos y autoriza el origen exacto de Pages si restringiste tu servicio; verifica la plantilla y las credenciales públicas de vue/index.html. Prueba el envío con un correo de prueba que controles. La reserva y la descarga de comprobantes tienen recorridos independientes del envío.

## 4. Prueba de aceptación en redes distintas

Entra por Pages desde una PC y crea un socio desde un celular con datos móviles. Comprueba que el formulario de contraseña se abre en el dominio de la API y regresa a Pages. Como administrador agrega una película con copias disponibles. En el celular busca su título y reserva un ejemplar. En Administración → Actualizar verifica que el contador de préstamos cambió. Prueba devolución, edición, retirada, cambio de contraseña y cierre de sesión. Recarga Pages durante la sesión. Comprueba que un socio no puede abrir el panel. Anota fecha, commit y URL pública en el registro SQA.

Para ejecutar en local sigue el README con npm start. Deja VITE_API_ORIGIN y PAGES_URL sin definir en ese entorno. El modo local usa cookies del mismo origen. Cada repositorio publicado por el mismo dueño bajo github.io comparte el origen con los demás: publica código de confianza bajo esa cuenta o configura un dominio dedicado a Sakila.

| Síntoma | Qué comprobar |
|---|---|
| Pages devuelve 404 | Source debe ser GitHub Actions. Espera el job deploy y usa su enlace con /ClubDeVideosSakila/. |
| La API devuelve 500 | Revisa DATABASE_URL, el estado de Supabase y db:init en la base correcta. |
| El navegador bloquea el acceso o recibe 403 | Compara APP_ORIGIN con el dominio del formulario y PAGES_URL con el sitio publicado. Recompila después de cambiar VITE_API_ORIGIN. |
| Falla el retorno del acceso | Inicia y termina en la misma pestaña con almacenamiento de sesión habilitado. Reinicia el flujo si caducó el código. |

Fuentes: [GitHub Pages y Actions](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages), [límites de Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits), [Supabase y PostgreSQL](https://supabase.com/docs/guides/database/connecting-to-postgres), [servicios web de Render](https://render.com/docs/web-services).
