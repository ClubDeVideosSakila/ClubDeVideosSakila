# Asientos y correo

Desde la carpeta del proyecto:

```powershell
npm run db:init
node scripts/funciones.cjs
npm start
```

El primer comando agrega las tablas `club.funciones` y `club.entradas`. El segundo prepara funciones de demostración para los siguientes siete días: tres salas, una película por sala a las 18:00 (Bolivia), 48 asientos y Bs 25 por entrada. No hay cobros reales. Repite ese comando cuando quieras ampliar la programación; no duplica las funciones existentes.

Entra con tu cuenta y abre **Mi club → Tu butaca en el cine → Consultar funciones**. Elige función y hasta seis asientos. La confirmación muestra las referencias de las entradas. La restricción única de PostgreSQL impide vender dos veces un asiento; si hay conflicto, toda la selección se revierte. Actualiza el mapa antes de volver a intentar. Las entradas quedan guardadas en `club.entradas`.

## EmailJS

Añade a `.env` los valores de tu cuenta:

```dotenv
EMAILJS_SERVICE_ID=
EMAILJS_TEMPLATE_ID=
EMAILJS_PUBLIC_KEY=
EMAILJS_PRIVATE_KEY=
```

La clave privada solo es necesaria si tu configuración de EmailJS la exige; permanece exclusivamente en el servidor. Habilita las solicitudes desde aplicaciones de servidor en tu cuenta EmailJS. Reinicia Node después de cambiar `.env`.

Configura el destinatario de la plantilla como `{{to_email}}`, el asunto como `Reserva Sakila: {{pelicula}}` y utiliza este contenido:

```text
Hola {{to_name}},
Tu reserva está confirmada.
Película: {{pelicula}}
Función: {{funcion}}
Sala: {{sala}}
Asientos: {{asientos}}
Total: Bs {{total}}
Referencias: {{referencia}}
```

El correo se envía al email de la cuenta que hizo la reserva, solo si marca la casilla de confirmación. Un fallo de EmailJS no deshace la reserva. No se reintenta automáticamente para evitar correos duplicados. No se han enviado correos reales durante el desarrollo: falta configurar tu cuenta y comprobar la entrega. EmailJS limita los envíos a una solicitud por segundo; reservas simultáneas pueden quedar confirmadas sin correo.

Referencia: [API oficial de envío EmailJS](https://www.emailjs.com/docs/rest-api/send/).
