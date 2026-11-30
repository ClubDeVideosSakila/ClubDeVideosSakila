<script setup>
import { useClub } from '../composables/useClub.js';
const club = useClub();
</script>

<template>
  <section class="hero container" id="inicio" aria-labelledby="inicio-titulo">
    <div class="hero__content">
      <p class="eyebrow"><span class="status-dot" aria-hidden="true"></span> El cine tiene un lugar para ti</p>
      <h1 id="inicio-titulo">Hay historias que merecen <em>otra noche.</em></h1>
      <p class="hero__description">Una buena película. Tu lugar favorito. Y todo el tiempo para dejarte llevar. Bienvenido a tu club de cine.</p>

      <div class="hero__actions">
        <a class="button button--primary" href="#/catalogo" :aria-current="['catalogo', 'pelicula'].includes(club.page) ? 'page' : null">
          Explorar el catálogo
          <svg class="icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M5 12h14m-6-6 6 6-6 6"/>
          </svg>
        </a>
        <a class="button button--text" href="#/mi-club" :aria-current="club.page === 'mi-club' ? 'page' : null">Conocer mi club</a>
      </div>

      <p class="hero__note">Descubre. Reserva. Vuelve a emocionarte.</p>
    </div>

    <figure class="hero__visual">
      <picture>
        <img src="../../assets/images/sakila-cinema.webp" width="1536" height="1024" alt="Sala de cine con butacas rojas e iluminación cálida" fetchpriority="high" decoding="async">
      </picture>
      <figcaption class="hero__caption"><span class="hero__caption-line" aria-hidden="true"></span>Apaga el ruido. Enciende el cine.</figcaption>
    </figure>
  </section>

  <div class="container">
    <aside class="notice notice--compact" aria-label="Disponibilidad del club">
      <span class="status-dot" aria-hidden="true"></span>
      <p>Explora películas y organiza tus reservas por {{ club.money(club.policies.dailyRateCents) }} al día. Esta demostración no realiza cobros.</p>
      <a href="#/ayuda" :aria-current="club.page === 'ayuda' ? 'page' : null">Saber más</a>
    </aside>
  </div>

  <section class="section container" aria-labelledby="generos-titulo">
    <header class="section-heading section-heading--split">
      <div>
        <p class="eyebrow">Para cada estado de ánimo</p>
        <h2 id="generos-titulo">El cine, a tu manera.</h2>
      </div>
      <a class="text-link" href="#/catalogo" :aria-current="['catalogo', 'pelicula'].includes(club.page) ? 'page' : null">Conocer el catálogo</a>
    </header>

    <div class="genre-grid">
      <article class="genre-card genre-card--action">
        <div class="genre-card__art" aria-hidden="true"><span>01</span></div>
        <p class="eyebrow">Siente la adrenalina</p>
        <h3>Acción</h3>
        <p>Historias que despiertan tu curiosidad y te llevan más allá.</p>
        <a href="#/catalogo?genero=accion" aria-label="Explorar el catálogo de películas">Explorar el catálogo</a>
      </article>

      <article class="genre-card genre-card--drama">
        <div class="genre-card__art" aria-hidden="true"><span>02</span></div>
        <p class="eyebrow">Quédate con la emoción</p>
        <h3>Drama</h3>
        <p>Personajes que se sienten cercanos. Historias que siguen contigo.</p>
        <a href="#/catalogo?genero=drama" aria-label="Explorar el catálogo de películas">Explorar el catálogo</a>
      </article>

      <article class="genre-card genre-card--scifi">
        <div class="genre-card__art" aria-hidden="true"><span>03</span></div>
        <p class="eyebrow">Imagina lo imposible</p>
        <h3>Ciencia ficción</h3>
        <p>Otros mundos, nuevas preguntas y un universo de posibilidades.</p>
        <a href="#/catalogo?genero=ciencia-ficcion" aria-label="Explorar el catálogo de películas">Explorar el catálogo</a>
      </article>
    </div>
  </section>

  <section class="how-it-works section container" id="como-funciona" aria-labelledby="pasos-titulo">
    <header class="section-heading">
      <p class="eyebrow">Tu próxima película te espera</p>
      <h2 id="pasos-titulo">Un buen plan, en tres pasos.</h2>
      <p>Encuentra una película, prepara tu reserva y lleva el control de tus devoluciones.</p>
    </header>

    <ol class="steps">
      <li><article><span class="step-number" aria-hidden="true">01</span><h3>Descubre</h3><p>Encuentra tu próxima película. Conoce su historia, su reparto y todo lo que la hace especial.</p></article></li>
      <li><article><span class="step-number" aria-hidden="true">02</span><h3>Reserva</h3><p>Elige los días de préstamo y revisa tu selección antes de confirmar una sesión a tu medida.</p></article></li>
      <li><article><span class="step-number" aria-hidden="true">03</span><h3>Disfruta y vuelve</h3><p>Organiza tus devoluciones y guarda en favoritos las historias que todavía te quedan por descubrir.</p></article></li>
    </ol>
  </section>

  <section class="club-banner container" aria-labelledby="banner-titulo">
    <div>
      <p class="eyebrow">Una comunidad de historias</p>
      <h2 id="banner-titulo">Tu próxima noche de cine<br>empieza aquí.</h2>
      <p>Haz espacio para las películas que todavía no sabes que vas a amar.</p>
    </div>
    <a class="button button--primary" href="#/catalogo">Entrar al catálogo</a>
  </section>
</template>
