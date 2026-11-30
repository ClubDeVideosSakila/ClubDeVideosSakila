# Publicación de Sakila

El navegador carga la interfaz en GitHub Pages. Render aloja el formulario de credenciales y la API Node. Supabase conserva las tablas del esquema privado club. GitHub recibe el código y el diseño documentado. El administrador sigue siendo un registro de club.socios con rol admin.

## Contrato entre los dos sitios

| Método y ruta en la API | Consumidor | Resultado |
|---|---|---|
| GET /acceso | Navegación desde Pages | Formulario de registro, inicio o cambio de clave, servido por la API mediante HTTPS. |
| GET /api/pages/destino | Formulario | URL fija del repositorio en Pages, configurada en el servidor. |
| POST /api/login o /api/register | Formulario del servidor | Sesión temporal en cookie HttpOnly del dominio de la API. |
| POST /api/pages/grant | Formulario con cookie | Sustituye la sesión temporal por un código efímero ligado al reto SHA-256 de la pestaña. |
| POST /api/pages/exchange | Pestaña que inició el acceso | Canjea el código y su verificador una sola vez, antes de dos minutos. |
| POST /api/account/password | Formulario con cookie | Cambia la contraseña y revoca las sesiones de la cuenta. |
| GET /api/session y rutas del club | Interfaz de Pages | Usa Authorization: Bearer para consultar la sesión, el catálogo y ejecutar acciones según el rol. |

El valor aleatorio state vincula el regreso con la pestaña de origen. El código viaja en el fragmento, que el navegador elimina al volver. El token se conserva en sessionStorage por pestaña. En modo local continúan la cookie HttpOnly y los formularios Vue. Las rutas funcionales y sus permisos están en [api.md](api.md).
