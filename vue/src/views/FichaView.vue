<script setup>
import { useClub } from '../composables/useClub.js';
const club = useClub();
</script>

<template>
  <section class="movie-section section container" id="ficha-pelicula" aria-labelledby="ficha-titulo">
    <a class="back-link" href="#/catalogo">← Volver al catálogo</a>

    <header class="page-heading">
      <p class="eyebrow">Antes de darle play</p>
      <h1 id="ficha-titulo">Conoce la película.</h1>
      <p>Una mirada a su historia, sus protagonistas y lo que te espera al otro lado de la pantalla.</p>
    </header>

    <div class="empty-state" v-if="club.loading" role="status">
      <h2>Cargando la ficha…</h2>
      <p>Un momento, estamos consultando la película.</p>
    </div>

    <div class="notice notice--error" v-else-if="club.error" role="alert">
      <p>{{ club.error }}</p>
      <button type="button" @click="club.loadMovies()">Volver a intentar</button>
    </div>

    <div class="empty-state empty-state--large" id="ficha-vacia" v-else-if="!club.currentMovie">
      <h2>Toda gran historia empieza con una elección.</h2>
      <p>Esta película no está disponible. Selecciona un título del catálogo para abrir su ficha.</p>
      <a class="button button--primary" href="#/catalogo">Explorar películas</a>
    </div>

    <article class="movie-detail" id="detalle-pelicula" aria-labelledby="detalle-titulo" v-else>
      <div class="notice notice--retry" v-if="club.apiWarning">
        <p>{{ club.apiWarning }}</p>
        <button type="button" @click="club.loadMovies()">Actualizar ficha</button>
      </div>

      <header>
        <p class="eyebrow" id="detalle-categoria">{{ club.currentMovie.genres.join(' · ') || 'Sin categoría' }}</p>
        <h2 id="detalle-titulo" tabindex="-1">{{ club.currentMovie.title }}</h2>
        <p id="detalle-titulo-original" v-if="club.currentMovie.originalTitle &amp;&amp; club.currentMovie.originalTitle !== club.currentMovie.title">Título original: {{ club.currentMovie.originalTitle }}</p>
      </header>

      <figure class="movie-poster" id="detalle-cartel">
        <img v-if="club.currentMovie.poster &amp;&amp; !club.imageErrors[club.currentMovie.id]" :src="club.currentMovie.poster" :alt="'Cartel de ' + club.currentMovie.title" width="400" height="600" decoding="async" @error="club.onImageError(club.currentMovie.id)">
        <figcaption v-else>Cartel no disponible.</figcaption>
      </figure>

      <dl class="movie-metadata">
        <dt>Año de estreno</dt><dd id="detalle-anio">{{ club.currentMovie.year || 'No disponible' }}</dd>
        <dt>Duración</dt><dd id="detalle-duracion">{{ club.currentMovie.runtime ? club.currentMovie.runtime + ' minutos' : 'No disponible' }}</dd>
        <dt>Clasificación por edades</dt><dd id="detalle-clasificacion">{{ club.currentMovie.certification }}</dd>
        <dt>Idioma original</dt><dd id="detalle-idioma">{{ club.currentMovie.language || 'No disponible' }}</dd>
        <dt>Tarifa por día</dt><dd id="detalle-tarifa">{{ club.money(club.policies.dailyRateCents) }}</dd>
        <dt>Plazo de préstamo</dt><dd id="detalle-plazo">De {{ club.policies.minDays }} a {{ club.policies.maxDays }} días</dd>
        <dt>Disponibilidad</dt><dd id="detalle-disponibilidad">{{ club.availabilityLabel(club.currentMovie) }}</dd>
      </dl>

      <section aria-labelledby="sinopsis-titulo">
        <h3 id="sinopsis-titulo">Sinopsis</h3>
        <p id="detalle-sinopsis">{{ club.currentMovie.overview || 'Sinopsis no disponible.' }}</p>
      </section>

      <section aria-labelledby="reparto-titulo">
        <h3 id="reparto-titulo">Reparto</h3>
        <ul class="cast-list" id="detalle-reparto" v-if="club.currentMovie.cast.length">
          <li v-for="(name, index) in club.currentMovie.cast" :key="club.currentMovie.id + '-reparto-' + index">{{ name }}</li>
        </ul>
        <p v-else>Información del reparto no disponible.</p>
      </section>

      <section aria-labelledby="trailer-titulo">
        <h3 id="trailer-titulo">Tráiler</h3>
        <figure class="trailer" v-if="club.trailerEmbed">
          <iframe :src="club.trailerEmbed" :title="'Tráiler de ' + club.currentMovie.title" loading="lazy" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
          <figcaption>Tráiler de {{ club.currentMovie.title }}.</figcaption>
        </figure>
        <p v-if="club.currentMovie.trailer"><a :href="club.currentMovie.trailer" target="_blank" rel="noopener noreferrer">Ver el tráiler en su plataforma original (se abre en otra pestaña)</a></p>
        <p id="trailer-estado" v-else>No hay un tráiler disponible para esta película.</p>
      </section>

      <form class="rental-form" id="formulario-alquiler" aria-describedby="alquiler-ayuda" @submit.prevent="club.addToCart(club.currentMovie, club.selectedDays)">
        <p id="alquiler-ayuda">Tarifa del club: {{ club.money(club.policies.dailyRateCents) }} por día. Recargo simulado: {{ club.money(club.policies.lateFeeCents) }} por cada día de retraso. No se realizan cobros reales.</p>
        <fieldset>
          <legend>Prepara tu alquiler</legend>
          <label for="dias-alquiler">Días de préstamo</label>
          <input type="number" id="dias-alquiler" name="dias" min="1" max="30" step="1" inputmode="numeric" required v-model="club.selectedDays" :aria-invalid="!club.validDays(club.selectedDays)" aria-describedby="dias-ayuda">
          <p id="dias-ayuda" :class="{ 'field-error': !club.validDays(club.selectedDays) }">Elige un número entero entre 1 y 30 días.</p>
          <p>Importe estimado: <output id="importe-alquiler" for="dias-alquiler">{{ club.validDays(club.selectedDays) ? club.money(club.amount(club.selectedDays)) : 'Revisa los días de préstamo' }}</output></p>
          <p v-if="club.validDays(club.selectedDays)">Devolución prevista: <time :datetime="club.dueFor(club.selectedDays)">{{ club.displayDate(club.dueFor(club.selectedDays)) }}</time></p>
          <button class="button button--primary" type="submit" :disabled="!club.validDays(club.selectedDays) || club.isRented(club.currentMovie.id) || club.isInCart(club.currentMovie.id)">{{ club.isRented(club.currentMovie.id) ? 'Alquiler activo' : club.isInCart(club.currentMovie.id) ? 'Ya está en tu carrito' : 'Añadir al carrito' }}</button>
          <button class="button button--secondary" type="button" :aria-pressed="club.isFavorite(club.currentMovie.id)" @click="club.toggleFavorite(club.currentMovie)">{{ club.isFavorite(club.currentMovie.id) ? 'Quitar de favoritos' : 'Guardar en favoritos' }}</button>
        </fieldset>
      </form>

      <a v-if="club.isInCart(club.currentMovie.id)" href="#/carrito">Revisar mi carrito</a>
    </article>
  </section>
</template>
