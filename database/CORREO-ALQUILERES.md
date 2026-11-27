# Confirmación de alquileres con EmailJS

Sakila gestiona alquileres de películas. Al confirmar el carrito, guarda los alquileres y puede enviar un resumen por EmailJS. Si el envío falla, los alquileres siguen registrados y el usuario puede descargar el comprobante PDF.

La integración actual utiliza el SDK del navegador. Configura en el elemento `#app` de `vue/index.html` los atributos `data-emailjs-service-id`, `data-emailjs-template-id` y `data-emailjs-public-key`. Nunca coloques una clave privada en el HTML.

En tu plantilla de EmailJS, usa `{{to_email}}` como destinatario. El código envía estas variables:

- `to_email` y `correo_cliente`: correo del destinatario.
- `to_name`: nombre del socio o «Socio Sakila» para invitados.
- `referencia`: referencia del primer alquiler del carrito.
- `fecha`: fecha del alquiler.
- `peliculas`: títulos, días e importes de todos los alquileres confirmados.
- `total`: importe total en bolivianos.

Contenido para el editor de código de la plantilla:

```html
<h1>Tu alquiler en Sakila</h1>
<p>Hola, {{to_name}}:</p>
<p>Registramos tu alquiler de películas.</p>
<p><strong>Referencia:</strong> {{referencia}}<br>
<strong>Fecha:</strong> {{fecha}}</p>
<pre style="white-space: pre-wrap; font-family: sans-serif;">{{peliculas}}</pre>
<p><strong>Total:</strong> {{total}}</p>
<p>Consulta tus fechas de devolución en Mi club.</p>
<p>Proyecto académico. No se realizan cobros reales.</p>
```
