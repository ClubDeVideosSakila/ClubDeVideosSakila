<script setup>
import { useClub } from '../composables/useClub.js';
import TarjetaPelicula from '../components/TarjetaPelicula.vue';
const club = useClub();
</script>

<template>
  <section class="favorites section container" id="favoritos" aria-labelledby="favoritos-titulo">
    <header class="page-heading">
      <p class="eyebrow">Guárdalas para otra noche</p>
      <h1 id="favoritos-titulo">Mis favoritos.</h1>
      <p>Un pequeño universo de películas que quieres ver, volver a ver o simplemente no olvidar.</p>
    </header>

    <p class="status-label" role="status">{{ club.state.favorites.length }} películas guardadas.</p>

    <div class="empty-state empty-state--large" id="favoritos-vacio" v-if="!club.state.favorites.length">
      <h2>Las historias que quieras volver a encontrar.</h2>
      <p>Tu lista está esperando su primera película. Descubre el catálogo y guarda tus próximas favoritas.</p>
      <a class="button button--primary" href="#/catalogo">Descubrir películas</a>
    </div>

    <ul class="movie-grid" id="lista-favoritos" aria-label="Películas favoritas" v-else>
      <li class="movie-grid__item" v-for="movie in club.state.favorites" :key="movie.id">
        <TarjetaPelicula :movie="movie" favorita />
      </li>
    </ul>
    </section>
</template>
