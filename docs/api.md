# API del club

Las rutas devuelven JSON. Los POST reciben `Content-Type: application/json` y el origen de la aplicación. La cookie HttpOnly identifica al usuario. El servidor comprueba los permisos en cada petición. Las operaciones sobre una cuenta abierta pueden enviar `X-Sakila-User` para detectar cambios de cuenta entre pestañas.

| Método y ruta | Acceso | Entrada y efecto |
| --- | --- | --- |
| GET /api/session | Público | Devuelve usuario, configuración y estado personal cuando hay sesión. |
| POST /api/register | Público | name, email, password. Crea un socio e inicia su sesión. |
| POST /api/login | Público | email, password. Devuelve usuario y estado e inicia sesión. |
| POST /api/logout | Con cookie, si existe | Cierra la sesión actual. |
| POST /api/account/password | Socio o administrador | currentPassword, newPassword. Verifica la clave actual y revoca las sesiones de esa cuenta. |
| GET /api/catalog | Público | Películas activas y disponibilidad. |
| GET /api/state | Con sesión | Carrito, favoritos y alquileres propios. |
| POST /api/actions/{acción} | Con sesión | addToCart, updateDays, removeFromCart, clearCart, toggleFavorite, checkout o returnRental. Devuelve resultado y estado. |
| GET /api/admin/dashboard | Administrador | Estadísticas e inventario, incluidos títulos retirados. |
| GET /api/admin/lookup/{imdbId} | Administrador | Consulta Cinemeta por IMDb. Devuelve una ficha editable. |
| POST /api/admin/add | Administrador | Crea un título con su identificador IMDb y ejemplares. |
| POST /api/admin/update | Administrador | Corrige los campos editables y el total de ejemplares de un título existente. |
| POST /api/admin/remove o /api/admin/restore | Administrador | Recibe id. Retira o restaura la película conservando el historial. |

## Buscar y guardar una película

`GET /api/admin/lookup/tt0107290` responde con `{ "movie": { "id": "tt0107290", "title": "Jurassic Park", "year": 1993, "genres": ["Aventura"], "poster": "…", "overview": "…" } }` (ejemplo abreviado). Buscar solo rellena el formulario. El administrador puede corregirlo o completarlo manualmente si el proveedor falla.

Ejemplo de cuerpo para alta o edición:

```json
{"id":"tt0107290","title":"Jurassic Park","year":1993,"genres":["Aventura"],"poster":"","overview":"Una visita a un parque de dinosaurios.","copies":3}
```

El inventario devuelve `movie` y `version` para cada fila. Al editar, la interfaz envía también `version` para detectar cambios de otro administrador. El alta admite de 1 a 10 000 ejemplares y la edición permite cero si todos han sido devueltos. El ID permanece fijo durante la edición. El total de ejemplares debe cubrir los préstamos activos. Guardar devuelve `200 {"ok":true}`. El servidor devuelve `{ "error": "mensaje" }` cuando rechaza una petición. Los casos incluyen 400 para campos inválidos, 401 para sesión ausente o contraseña actual incorrecta, 403 para un socio en una ruta administrativa, 404 para un título desconocido, 409 para duplicados o stock incompatible y 502 para una consulta externa fallida.

## Contraseña

La contraseña nueva debe tener de 10 a 128 caracteres. El usuario envía solo su clave actual y la nueva. Su identidad procede de la sesión. Una operación correcta responde `200 {"ok":true}`, cierra las sesiones existentes y permite volver a entrar con la clave nueva.
