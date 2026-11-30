# Cómo demostrar que funciona

## Qué se comprobó en local

Se ejecutaron 48 pruebas con Node y una base PostgreSQL exclusiva de pruebas. Pasaron las 48. Con Chrome se completó registro, vuelta del formulario alojado a la web del club, préstamo, devolución, cambio de clave, nuevo acceso y recarga entre dos orígenes locales. EmailJS se simuló en ese recorrido. La matriz de tamaños incluye 36 vistas o estados en Chrome y 27 vistas en Edge. No se observó desbordamiento horizontal en esas mediciones. La auditoría móvil local de la portada dio 91 en rendimiento, 100 en accesibilidad y 100 en buenas prácticas. Nu examinó el HTML compilado, el formulario de acceso y las ocho hojas CSS. Consulta [la evidencia resumida](resultados-locales.json).

## Repetir en el dominio público

1. Una vez en producción, ejecuta GitHub → Actions → **Verificar la entrega publicada** → Run workflow en main. Descarga los artefactos. El primer trabajo comprueba PostgreSQL de pruebas, el acceso público a la API, el HTML servido, las hojas CSS del mismo commit y Lighthouse en Inicio y Catálogo. Se acepta al menos 91 en cada categoría y ruta. Si falla, abre el informe, corrige el problema y vuelve a medir.
2. Los otros cuatro trabajos abren Chrome, Firefox, Safari de macOS y Edge. Comprueban Inicio, Catálogo y Ayuda en un viewport CSS de 360, 768 y 1280 px, guardan medidas y capturas. Un navegador de escritorio a 360 px reproduce el diseño estrecho. Repite además los gestos y el teclado virtual desde un celular real.
3. Completa la matriz con el navegador y su versión, fecha, commit, dispositivo, enlace al informe y defectos con su corrección. En cada ancho prueba navegación, tarjeta y ficha, formularios legibles, sin controles ocultos y con foco visible. Revisa con Tab, Shift+Tab y Enter. Comprueba los avisos de error con NVDA o VoiceOver. Un resultado automático no evalúa por completo el uso con lector de pantalla.

| Navegador requerido | 360 px | 768 px | 1280 px | Prueba publicada y evidencia |
|---|---|---|---|---|
| Chrome | Local | Local | Local | Adjuntar después de publicar |
| Microsoft Edge | Local | Local | Local | Adjuntar después de publicar |
| Firefox | Por verificar | Por verificar | Por verificar | Ejecutar el trabajo Firefox y revisar los formularios |
| Safari | Por verificar | Por verificar | Por verificar | Ejecutar el trabajo Safari y revisar en macOS o iPhone |

## Ensayo con personas y dos redes

- En una PC abre Pages con el administrador. Agrega una ficha de prueba con un ejemplar y anota su título exacto. Usa la consulta Cinemeta o completa el formulario a mano.
- En un celular desactiva Wi-Fi y abre la misma dirección con datos móviles. Registra un socio, busca el título, resérvalo y recarga. Comprueba que el panel de administración está reservado al administrador.
- En la PC actualiza Administración. Comprueba que queda un ejemplar prestado. Desde el celular devuelve la película. Verifica el nuevo estado en ambos. Cambia la contraseña del socio y vuelve a entrar. Revisa comprobante PDF y, con una dirección propia y EmailJS configurado, el envío de confirmación.
- Registra resultados, fecha, URL y commit. Retira la ficha de prueba desde el panel al acabar. En las evidencias tapa correos, contraseñas, URI de PostgreSQL y tokens.
- En las entrevistas anota rol, tarea observada, dificultad, decisión y repetición después del ajuste. Incorpora únicamente observaciones reales al perfil. Añade los enlaces de Figma y del despliegue en `docs/perfil/datos.json`, actualiza el capítulo 4 y regenera el PDF.

Enlace de ejecución pública: pendiente de completar por el equipo. Enlace de prototipo: pendiente de generar en Figma. El paquete incluye los fuentes para repetir ambos procesos.
