# Capítulo 1. Marco referencial

## 1.1 Introducción y contexto

El Club de Videos Sakila es un proyecto académico de la asignatura Tecnologías Web I de la Universidad Católica Boliviana «San Pablo», sede La Paz. Una persona puede consultar películas, elegir cuántos días desea alquilarlas, reservar un ejemplar y registrar su devolución. El administrador mantiene el inventario y revisa la actividad del club. El sistema modela un videoclub con copias limitadas y alquileres simulados.

## 1.2 Antecedentes

Kanopy documenta una búsqueda por título o palabra clave y filtros por género, idioma y subtítulos. La colección de una biblioteca determina la oferta disponible (Kanopy, s. f.). The Criterion Channel presenta colecciones temáticas y agrupaciones por dirección cinematográfica que invitan a explorar sin conocer un título de antemano (The Criterion Channel, s. f.). Se comparan las funciones documentadas públicamente. Los detalles de sus servidores son desconocidos.

| Criterio | Kanopy | The Criterion Channel | Sakila |
| Exploración | Búsqueda con filtros y resultados sugeridos | Selección editorial por temas y autores | Catálogo filtrable y ficha con disponibilidad |
| Unidad de interacción | Título dentro de una colección de biblioteca | Película o colección para visionado | Ejemplar sujeto a reserva y devolución |
| Diseño aplicable | Filtros visibles al buscar | Jerarquía visual del cartel y el título | Tarjeta reutilizable con título, estado y acciones |
| Arquitectura observable | Portal web y aplicación móvil documentados | Portal web organizado en colecciones | SPA Vue, API HTTP y base PostgreSQL documentadas |

## 1.3 Problema

Cuando se consulta una ficha y se registra el préstamo en lugares distintos, resulta difícil saber cuántas copias quedan. Una reserva duplicada o una ficha retirada puede provocar una expectativa incorrecta en el socio. En la configuración inicial, un sitio limitado a una sola red también dificulta comprobar el inventario a distancia. Son riesgos del flujo analizado; su frecuencia en usuarios reales requiere observación.

Pregunta de investigación. ¿Qué dificultades encuentran el socio y el administrador al consultar disponibilidad, confirmar un préstamo y seguir una devolución desde dispositivos y redes diferentes?

## 1.4 Objetivos

Objetivo general. Desarrollar y evaluar una interfaz web responsiva para el Club de Videos Sakila que permita consultar películas, gestionar ejemplares y seguir alquileres desde distintas redes.

1. Analizar las necesidades del visitante, el socio y el administrador mediante la revisión del flujo existente y entrevistas de validación.
2. Diseñar la arquitectura de información, los wireframes y el sistema visual para móvil, tableta y escritorio.
3. Codificar las vistas semánticas y los componentes reutilizables con Vue y CSS adaptable.
4. Integrar el catálogo, las cuentas y los préstamos con la API del club y una base PostgreSQL compartida.
5. Validar accesibilidad, rendimiento, compatibilidad y funcionamiento del sitio publicado.

## 1.5 Justificación y alcance

La separación entre vistas, servicios y reglas de alquiler permite modificar el diseño de una tarjeta sin alterar los cálculos del préstamo. La API verifica la identidad antes de autorizar acciones administrativas. Una base común permite que la devolución realizada por un socio repercuta en el inventario que ve el resto.

Los encabezados, etiquetas de campos, mensajes de estado y foco visible ayudan a quienes navegan con teclado o tecnología de asistencia. La finalidad es que una persona conozca el resultado de guardar, reservar o devolver. El alcance comprende cuentas, favoritos, carrito, comprobantes y estadísticas. Los cobros y multas son simulados. La distribución de largometrajes queda fuera del proyecto.

## Planificación y obtención de evidencia

Se propone un trabajo por sprints de una semana. El primero reúne necesidades y criterios. El segundo produce wireframes y componentes. El tercero integra la publicación y los datos. El cuarto contrasta el producto con los criterios de aceptación y prepara la entrega. El equipo asignará responsables de producto, facilitación y desarrollo, y registrará en cada revisión lo completado, los impedimentos y el siguiente ajuste. Esta planificación distingue tareas previstas de resultados medidos (Schwaber y Sutherland, 2020).

Para validar los requisitos, pide a un socio que localice una película y explique cómo reconoce la última copia. Pide a un administrador que corrija un título con ejemplares prestados. Registra dispositivo, tarea, dificultad observada y corrección acordada, evitando datos identificativos. Evidencia disponible: {{evidencia_entrevistas}}.

# Capítulo 2. Marco teórico

## 2.1 Usabilidad y arquitectura de información

La norma ISO 9241-11 vincula la usabilidad con eficacia, eficiencia y satisfacción en un contexto concreto (ISO, 2018). Para Sakila, la eficacia se puede observar al completar una reserva y la eficiencia al encontrar su fecha de devolución. La satisfacción requiere preguntar al usuario. Una puntuación de Lighthouse no mide por sí sola esa percepción.

La navegación separa descubrimiento, selección y seguimiento en Catálogo, Carrito y Mi club. Una tarjeta conserva el mismo título, cartel y acción en Catálogo y Favoritos. Esta consistencia reduce lo que hay que volver a aprender entre pantallas (Krug, 2014).

## 2.2 Sistema visual y diseño adaptable

Los tokens de diseño son decisiones reutilizables. El color primario #d8ad68 identifica acciones sobre el fondo #101211. La familia Georgia distingue títulos y Segoe UI identifica controles y texto de lectura. Los radios, separaciones y el ancho máximo se documentan junto al sistema de diseño en Figma. Un cambio de color global empieza en vue/css/variables.css.

El reset de base.css unifica márgenes de títulos y párrafos y aplica box-sizing a los elementos y sus pseudoelementos. El modelo de caja distingue contenido, relleno, borde y margen. Con box-sizing: border-box el ancho declarado incluye relleno y borde. Flexbox distribuye controles sobre un eje y Grid organiza las tarjetas en filas y columnas. Las media queries cambian el número de columnas y la colocación de controles. El diseño se contrasta primero a 360 px y después a 768 y 1280 px. La hoja actual combina reglas base con adaptaciones de ancho mínimo y máximo.

## 2.3 Implementación de la interfaz

HTML aporta estructura mediante header, nav, main, article, form y footer. La etiqueta label relaciona un campo con su nombre. aria-live o role=status anuncian resultados sin cambiar el foco. Los botones nativos conservan la interacción por teclado. Los criterios de WCAG y los patrones WAI-ARIA permiten evaluar esos comportamientos (W3C, 2023).

Vue agrupa plantilla y comportamiento en componentes .vue. v-model sincroniza un campo con el estado y @click conecta un evento con una acción. El método fetch envía solicitudes HTTPS. Las promesas y async/await permiten esperar la respuesta sin recargar la página. Vite compila módulos y estilos para el navegador. El servidor Node usa pg para consultas parametrizadas y transacciones.

## 2.4 Herramientas y entorno

Figma documenta capas, variables, componentes y navegación antes de la inspección visual. VS Code permite localizar cada vista y editar sus archivos. Vite ofrece recarga en desarrollo. Live Server permite inspeccionar el resultado compilado en dist. Git registra cambios por objetivo y GitHub Actions genera la versión para Pages. Lighthouse y el comprobador Nu permiten repetir auditorías y conservar evidencia. En este repositorio el formato de código sigue los archivos existentes; Prettier y ESLint podrían añadirse como herramientas de edición.

---pagina---

# Capítulo 3. Marco práctico

## 3.1 Requisitos y backlog de producto

Los requisitos funcionales abarcan consultar películas (RF1), gestionar la cuenta (RF2), alquilar y devolver (RF3), administrar ejemplares (RF4) y revisar estadísticas (RF5). Los requisitos no funcionales incluyen tres anchos de pantalla (RNF1), uso por teclado (RNF2), disponibilidad pública por HTTPS (RNF3), puntuaciones superiores a 90 en las tres categorías solicitadas (RNF4) y persistencia compartida entre redes (RNF5).

| Prioridad e historia | Criterios de aceptación |
| Alta · HU1 / RF1. Como visitante quiero filtrar el catálogo para encontrar un título. | Buscar por título devuelve coincidencias. Al limpiar filtros vuelve la lista. La ficha muestra disponibilidad. |
| Alta · HU2 / RF2. Como socio quiero crear mi cuenta y cambiar la clave para acceder a mi historial. | El registro público asigna socio. Cambiar la clave exige la actual. Después solo funciona la nueva. |
| Alta · HU3 / RF3. Como socio quiero conocer días e importe para confirmar mi préstamo. | La reserva requiere stock disponible. Tras confirmar, el préstamo aparece en Mi club. Al devolver, cambia su estado. |
| Alta · HU4 / RF4. Como administrador quiero completar y corregir una ficha para mantener el inventario. | Buscar por IMDb rellena campos editables. La carga manual sigue disponible. Reducir copias por debajo de los préstamos se rechaza. |
| Media · HU5 / RF4. Como administrador quiero retirar títulos para dejar de ofrecerlos. | El título retirado desaparece del catálogo. El historial se conserva. Restaurar vuelve a publicarlo. |
| Media · HU6 / RF5. Como administrador quiero ver la actividad para conciliar el inventario. | Al registrar una devolución y actualizar el panel, cambian los contadores. Un socio carece del permiso administrativo. |
| Alta · HU7 / RNF3 y RNF5. Como usuario remoto quiero entrar desde mi red para usar el mismo catálogo. | Un celular con datos móviles ve el título agregado desde otra red. Al recargar, la reserva sigue en la cuenta correcta. |

## 3.2 Diseño y wireframing en Figma

La fase Lo-Fi conserva el orden de encabezado, navegación, contenido, formularios y acciones con superficies grises. La fase de sistema visual define colores, tipografía, espaciados y componentes de botón, entrada y tarjeta. La fase Hi-Fi conserva la composición del sitio y añade textos editables y enlaces entre pantallas. Cuando hay una imagen de composición se mantiene como capa identificada para conservar la fidelidad visual.

Se prepararon doce pantallas o estados en tres anchos y dos fidelidades, con 72 frames más el sistema de diseño. El flujo principal va de Inicio a Catálogo, Ficha, Carrito y Mi club. El generador se ejecuta dentro de Figma Design; el enlace público de diseño y el del prototipo deben registrarse tras verificar los permisos de lectura.

Para inspeccionar la jerarquía, abre el frame de Inicio en 360 px y sigue la acción «Explorar el catálogo». En la ficha, identifica la información de disponibilidad antes de llegar al carrito. En 768 y 1280 px compara la posición de los filtros y las tarjetas. El flujo de cuenta permite revisar aparte los pasos del registro y el cambio de contraseña.

| Elemento de diseño | Correspondencia en el proyecto |
| Colores, radios y tipografía | vue/css/variables.css |
| Botón, entrada y tarjeta | vue/css y vue/src/components |
| Navegación de prototipo | vue/src/router y vue/src/views |

---pagina---

## Láminas de diseño

[[fig:figma|Comparación de la portada móvil en baja y alta fidelidad y la portada de escritorio. El prototipo editable se genera en Figma.]]

El socio puede consultar datos antes de decidir un préstamo. El botón principal utiliza la misma señal de color en los tres anchos. El texto ocupa una columna en móvil y comparte espacio con la imagen en escritorio. Para el handoff se comparan las variables con variables.css y los controles con FormularioPelicula.vue y TarjetaPelicula.vue. El repositorio incluye las composiciones, el generador y las instrucciones para publicar el prototipo.

## 3.3 Modelo C4

Se emplean los tres niveles pertinentes al proyecto. El contexto explica a quién sirve Sakila y cuáles son sus dependencias. Los contenedores muestran dónde se ejecuta el código y cómo se comparten los datos. Los componentes detallan la SPA. Cada figura tiene una fuente DOT editable y una versión SVG ampliable en docs/c4 (Brown, s. f.).

---pagina---

## Contexto y contenedores

[[fig:01-contexto|Nivel 1. El videoclub ofrece funciones diferentes a visitante, socio y administrador. Cinemeta, EmailJS y los servicios de medios quedan fuera de su límite.]]

[[fig:02-contenedores|Nivel 2. Pages distribuye la SPA. Vue se ejecuta en el navegador, Render recibe las operaciones y Supabase conserva los datos. El marco delimita los contenedores del club.]]

---pagina---

## Nivel 3 del modelo C4

[[fig:03-componentes|Nivel 3. App.vue selecciona una vista según la ruta. Las vistas y los componentes usan el estado compartido; los servicios comunican las operaciones del usuario al servidor.]]

## 3.4 Estructura de la implementación

Las nueve vistas están en vue/src/views y los controles reutilizables en vue/src/components. vue/src/router lee las rutas con #. vue/css contiene variables, base, layout y componentes. vue/assets guarda imágenes e iconos. El cliente de la API está en vue/src/api y las reglas reutilizadas están en shared. server aplica permisos y transacciones; database define las tablas y scripts inicializa el catálogo, crea administradores y ejecuta el modo temporal.

## 3.5 Calidad de la interfaz

La prueba por roles sigue este orden: registrar socio, entrar, agregar al carrito, reservar, devolver, cambiar contraseña, volver a entrar y cerrar sesión. El recorrido administrativo comprende alta desde IMDb, carga manual, edición, protección del stock, retiro, restauración y actualización de estadísticas. Para accesibilidad se comprueban etiquetas, orden de foco, activación por teclado, avisos dinámicos y contraste.

Los resultados locales y sus límites se detallan en docs/sqa/README.md. Una auditoría sobre la portada local con Chrome alcanzó 91 en rendimiento, 100 en accesibilidad y 100 en buenas prácticas. Se utilizó el artefacto compilado, con Vue y la API en orígenes distintos. El tiempo de red del alojamiento puede modificar las cifras. La regla de aceptación exige superar 90 en cada categoría de la URL pública.

El plan de navegador cubre Chrome, Firefox, Safari y Edge a 360, 768 y al menos 1200 px. El registro de SQA distingue medición local, repetición en el sitio público y revisión manual con Safari. Se usa el validador Nu para HTML y CSS, además de una revisión de foco y avisos que una validación sintáctica no puede medir.

## 3.6 Presupuesto estimado

El cálculo usa una tarifa académica hipotética de Bs 30 por hora. Representa esfuerzo planificado. Los precios y cuotas de alojamiento se comprueban al contratar. Los valores siguientes no son gastos ejecutados.

| Actividad | Horas | Costo estimado |
| Requisitos y entrevistas | 6 | Bs 180 |
| Wireframes, sistema visual y C4 | 10 | Bs 300 |
| Programación de interfaz e integración | 18 | Bs 540 |
| Pruebas, documentación y publicación | 8 | Bs 240 |
| Total de trabajo | 42 | Bs 1.260 |

En un piloto con planes sin cargo dentro de sus cuotas se prevé Bs 0 de servicios. Si la asignatura exige disponibilidad sostenida, el equipo deberá presupuestar las instancias elegidas y actualizar el total con el precio real. La elección afecta el tiempo de arranque, las pausas por inactividad y la conservación de respaldos.

---pagina---

# Capítulo 4. Conclusiones y entrega

## 4.1 Evaluación de objetivos

1. Analizar. La revisión permitió distinguir tres roles y describir siete historias con criterios observables. Para cerrar la validación con usuarios, el equipo debe incorporar las observaciones de entrevista y las correcciones resultantes.
2. Diseñar. Las composiciones y los modelos C4 vinculan el diseño con el código. El autor debe abrir el prototipo en Figma, inspeccionar los tres flujos y aportar sus enlaces públicos para demostrar el handoff.
3. Codificar. La interfaz se organiza en nueve vistas Vue, componentes comunes y estilos separados. El ensayo responsivo comprueba el ancho efectivo y busca desbordamientos; la inspección visual evalúa además legibilidad y foco.
4. Integrar. El flujo entre sitios se probó con un navegador y una API en orígenes distintos. El servidor autentica y autoriza las operaciones. Supabase alojará el esquema PostgreSQL usado por el proyecto una vez configurada la conexión del equipo.
5. Validar y desplegar. Las pruebas locales verifican reglas, transacciones, sesiones y navegación. Quedan vinculadas a la entrega la auditoría del dominio público, las revisiones de los navegadores del curso y la prueba desde dos redes.

## 4.2 Productos que debe poder abrir el docente

Repositorio de código: {{repositorio}}

Dirección prevista de GitHub Pages: {{sitio_previsto}}

Comprobación del sitio público: {{sitio_verificado}}

Archivo de diseño en Figma: {{figma_diseno}}

Prototipo navegable: {{figma_prototipo}}

Fecha y evidencia de verificación pública: {{fecha_verificacion}}

Una vez que los enlaces estén publicados, el equipo debe abrirlos desde una ventana privada y repetir desde un celular con datos móviles. Al finalizar, debe actualizar los resultados pendientes y regenerar este PDF para que la entrega refleje las evidencias observadas.

---pagina---

# Referencias

## Bibliografía

International Organization for Standardization. (2018). Ergonomics of human-system interaction — Part 11: Usability: Definitions and concepts (ISO 9241-11:2018). ISO.

Krug, S. (2014). Don’t make me think, revisited: A common sense approach to web usability (3.ª ed.). New Riders.

Universidad Católica Boliviana «San Pablo», Carrera de Ingeniería de Sistemas. (s. f.). Guía metodológica para el perfil de proyecto de asignatura: Tecnologías Web I (SIS-214) [Guía docente].

## Webgrafía

Brown, S. (s. f.). The C4 model for visualising software architecture. https://c4model.com/diagrams

Figma. (s. f.). Plugin quickstart guide. https://developers.figma.com/docs/plugins/plugin-quickstart-guide/

GitHub. (s. f.). Using custom workflows with GitHub Pages. https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages

Google. (s. f.). Introduction to Lighthouse. Chrome for Developers. https://developer.chrome.com/docs/lighthouse/overview

Kanopy. (s. f.). Searching for a film. Kanopy Help. https://help.kanopy.com/en-us/4134.htm

Schwaber, K., y Sutherland, J. (2020). La Guía de Scrum. Scrum Guides. https://scrumguides.org/download.html

Supabase. (s. f.). Connect to your database. https://supabase.com/docs/guides/database/connecting-to-postgres

The Criterion Channel. (s. f.). Browse. https://www.criterionchannel.com/browse

Vue.js. (s. f.). Introduction. https://vuejs.org/guide/introduction.html

World Wide Web Consortium. (2023). Web Content Accessibility Guidelines (WCAG) 2.2. https://www.w3.org/TR/WCAG22/
