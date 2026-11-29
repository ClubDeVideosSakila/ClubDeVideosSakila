<script setup>
import { useClub } from '../composables/useClub.js';
const club = useClub();
</script>

<template>
  <section class="help section container" id="ayuda" aria-labelledby="ayuda-titulo">
    <header class="page-heading">
      <p class="eyebrow">Estamos para orientarte</p>
      <h1 id="ayuda-titulo">Todo listo para tu próxima sesión.</h1>
      <p>Conoce el club y encuentra respuestas antes de elegir tu primera película.</p>
    </header>

    <div class="help-layout">
      <aside class="help-intro" aria-labelledby="help-intro-titulo">
        <h2 id="help-intro-titulo">El cine se disfruta<br>sin complicaciones.</h2>
        <p>Desde descubrir una película hasta devolverla a tiempo: aquí empieza una experiencia sencilla.</p>
        <a class="text-link" href="#/inicio#como-funciona">Así funciona Sakila →</a>
      </aside>

      <div class="faq-list">
        <details class="help-item">
          <summary>¿Cómo reservo una película?</summary>
          <p>Abre su ficha desde el <a href="#/catalogo">catálogo</a>, elige de 1 a 30 días y añádela al carrito. Revisa el importe y la fecha de devolución; después pulsa «Confirmar reserva». La película aparecerá en Mi club.</p>
        </details>

        <details class="help-item">
          <summary>¿Cuánto cuesta el alquiler?</summary>
          <p>La tarifa de esta demostración es {{ club.money(club.policies.dailyRateCents) }} por película y día. Por ejemplo, tres días cuestan {{ club.money(club.policies.dailyRateCents * 3) }}. Se aceptan plazos enteros de 1 a 30 días. Los importes son reglas del club y no precios de la fuente de películas.</p>
        </details>

        <details class="help-item">
          <summary>¿Qué información tiene cada película?</summary>
          <p>La ficha muestra la información disponible en el catálogo: sinopsis, año, duración, géneros, clasificación, reparto y cartel. Si la fuente incluye un tráiler, también encontrarás su enlace. Los datos que no estén disponibles se indican expresamente.</p>
        </details>

        <details class="help-item">
          <summary>¿Guardar en favoritos equivale a reservar?</summary>
          <p>No. Los favoritos son tu lista de películas de interés. La reserva se realiza únicamente al confirmar las películas del <a href="#/carrito">carrito</a>.</p>
        </details>

        <details class="help-item">
          <summary>¿Cómo registro una devolución?</summary>
          <p>Entra a <a href="#/mi-club?seccion=pendientes">Pendientes de devolución</a> y pulsa «Registrar devolución» en la película correspondiente. El préstamo pasará al historial y cualquier recargo dejará de aumentar.</p>
        </details>

        <details class="help-item">
          <summary>¿Cómo funcionan las multas simuladas?</summary>
          <p>Se añaden {{ club.money(club.policies.lateFeeCents) }} por cada día de calendario posterior a la fecha límite. Las fechas se calculan con la hora de Bolivia. El día de vencimiento no genera recargo.</p>
        </details>

        <details class="help-item">
          <summary>¿Dónde se guarda mi actividad?</summary>
          <p>Al iniciar sesión, el club guarda el carrito, los favoritos y los alquileres en tu cuenta. Como invitado, se guardan en este navegador y dispositivo. Si borras los datos del sitio, cambias de navegador o usas navegación privada, tu actividad puede no conservarse. Si no se puede guardar, el club te mostrará un aviso.</p>
        </details>

        <details class="help-item">
          <summary>¿Esta demostración realiza cobros o reproduce películas completas?</summary>
          <p>No. Sakila es un proyecto académico de gestión de alquileres. Las reservas y multas son simuladas, no hay pagos reales ni acceso a películas completas.</p>
        </details>
      </div>
    </div>
  </section>
</template>
