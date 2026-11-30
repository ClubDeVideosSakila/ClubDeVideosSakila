<script setup lang="ts">
import { useClub } from '../composables/useClub.js';
const club = useClub();
import type { Pelicula } from '../api/tipos';
// Recibe una película y, opcionalmente, si debe mostrarse con estilo de favorita.
defineProps<{ movie: Pelicula; favorita?: boolean }>();
</script>

<template>
  <article :class="favorita ? 'favorite-card' : 'movie-card'">
    <figure class="movie-card__poster">
      <img v-if="movie.poster &amp;&amp; !club.imageErrors[movie.id]" :src="movie.poster" :alt="'Cartel de ' + movie.title" width="300" height="450" loading="lazy" decoding="async" @error="club.onImageError(movie.id)">
      <figcaption v-else>Cartel no disponible.</figcaption>
    </figure>

    <header>
      <p class="movie-card__category">{{ movie.genres.join(' · ') || 'Sin categoría' }}</p>
      <h3 class="movie-card__title"><a :href="club.movieUrl(movie)">{{ movie.title }}</a></h3>
    </header>

    <dl class="movie-card__metadata">
      <dt>Año</dt><dd>{{ movie.year || 'No disponible' }}</dd>
      <dt>Duración</dt><dd>{{ movie.runtime ? movie.runtime + ' min' : 'No disponible' }}</dd>
      <dt>Clasificación</dt><dd>{{ movie.certification }}</dd>
      <dt>Alquiler por día</dt><dd>{{ club.money(club.policies.dailyRateCents) }}</dd>
    </dl>

    <p>{{ club.availabilityLabel(movie) }}</p>

    <!-- El enlace abre la ficha para continuar con el alquiler; el botón alterna el favorito. -->
    <div class="movie-card__actions">
      <a class="button button--secondary" :href="club.movieUrl(movie)">Ver ficha y alquiler</a>
      <button type="button" :aria-pressed="club.isFavorite(movie.id)" :aria-label="(club.isFavorite(movie.id) ? 'Quitar de favoritos: ' : 'Guardar en favoritos: ') + movie.title" @click="club.toggleFavorite(movie)">{{ club.isFavorite(movie.id) ? 'Quitar de favoritos' : 'Guardar en favoritos' }}</button>
    </div>
  </article>
</template>
