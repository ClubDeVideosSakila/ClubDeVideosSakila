<script setup>
import { useClub } from '../composables/useClub.js';
import TarjetaPelicula from '../components/TarjetaPelicula.vue';
const club = useClub();
</script>

<template>
  <section class="catalog section container" id="catalogo" aria-labelledby="catalogo-titulo">
    <header class="page-heading">
      <p class="eyebrow">Busca. Descubre. Encuentra.</p>
      <h1 id="catalogo-titulo">Una historia para cada noche.</h1>
      <p>Explora por género, descubre un reparto o encuentra esa película de la que todos hablan.</p>
    </header>

    <div class="catalog-layout">
      <aside class="filter-panel" aria-labelledby="filtros-panel-titulo">
        <h2 id="filtros-panel-titulo">Encuentra tu película</h2>

        <form class="catalog-filters" id="formulario-filtros" role="search" aria-label="Buscar y filtrar películas" aria-describedby="filtros-ayuda" @submit.prevent @reset.prevent="club.resetFilters">
          <p id="filtros-ayuda">Busca por título o reparto dentro del catálogo cargado. Los resultados cambian mientras escribes.</p>

          <fieldset class="filter-fields" :disabled="club.loading">
            <legend>Búsqueda y filtros</legend>

            <div class="form-field">
              <label for="busqueda">Título o integrante del reparto</label>
              <input type="search" id="busqueda" name="busqueda" v-model="club.filters.search" placeholder="Película o nombre del reparto" maxlength="100" autocomplete="off">
            </div>

            <div class="form-field">
              <label for="categoria">Categoría</label>
              <select id="categoria" name="categoria" v-model="club.filters.genre">
                <option value="">Todas las categorías</option>
                <option v-for="genre in club.availableGenres" :key="genre" :value="club.genreValue(genre)">{{ genre }}</option>
              </select>
            </div>

            <div class="form-field">
              <label for="clasificacion">Clasificación por edades</label>
              <select id="clasificacion" name="clasificacion" v-model="club.filters.certification" aria-describedby="clasificacion-ayuda">
                <option value="">Todas las clasificaciones</option>
                <option value="G">G · Público general</option>
                <option value="PG">PG · Orientación parental</option>
                <option value="PG-13">PG-13 · Advertencia parental</option>
                <option value="R">R · Restringida</option>
                <option value="NC-17">NC-17 · Mayores de 17 años</option>
                <option value="sin-clasificar">Sin clasificación disponible</option>
              </select>
              <p id="clasificacion-ayuda">Referencias de clasificación de Estados Unidos. Algunos títulos no tienen clasificación informada.</p>
            </div>

            <div class="form-field">
              <label for="orden">Ordenar películas</label>
              <select id="orden" name="orden" v-model="club.filters.sort">
                <option value="titulo-asc">Título: A a Z</option>
                <option value="estreno-desc">Estreno más reciente</option>
                <option value="duracion-asc">Menor duración</option>
                <option value="tarifa-asc">Menor tarifa de alquiler</option>
              </select>
            </div>

            <button class="button button--secondary" type="reset">Limpiar filtros</button>
          </fieldset>
        </form>
      </aside>

      <div class="catalog__results" aria-labelledby="resultados-titulo" :aria-busy="club.loading">
        <h2 id="resultados-titulo">La cartelera</h2>
        <p class="status-label" id="catalogo-estado" role="status" aria-atomic="true">{{ club.loading ? 'Cargando películas…' : club.error ? 'No pudimos actualizar el catálogo.' : club.filteredMovies.length + ' películas encontradas.' }}</p>

        <div class="notice notice--retry" v-if="club.apiWarning">
          <p>{{ club.apiWarning }}</p>
          <button type="button" @click="club.loadMovies()" :disabled="club.loading">Actualizar catálogo</button>
        </div>
        <div class="empty-state" v-if="club.loading">
          <h3>Preparando tu próxima historia.</h3>
          <p>Estamos consultando la cartelera. Esto puede tardar unos segundos.</p>
        </div>

        <div class="notice notice--error" id="catalogo-error" role="alert" v-else-if="club.error">
          <p>{{ club.error }}</p>
          <button type="button" @click="club.loadMovies()">Volver a intentar</button>
        </div>

        <div class="empty-state" id="catalogo-sin-resultados" v-else-if="!club.filteredMovies.length">
          <h3>No encontramos películas con esos criterios.</h3>
          <p>Prueba con otro título, un nombre del reparto o una categoría diferente.</p>
          <button type="button" @click="club.resetFilters">Limpiar filtros</button>
        </div>

        <ul class="movie-grid" id="lista-peliculas" aria-label="Películas disponibles" v-else>
          <li class="movie-grid__item" v-for="movie in club.pagedMovies" :key="movie.id">
            <TarjetaPelicula :movie="movie" />
          </li>
        </ul>

        <nav class="pagination" aria-label="Páginas del catálogo" v-if="!club.loading &amp;&amp; !club.error &amp;&amp; club.totalPages > 1">
          <button type="button" :disabled="club.pageNumber <= 1" @click="club.changePage(-1)">Página anterior</button>
          <p>Página {{ club.pageNumber }} de {{ club.totalPages }}</p>
          <button type="button" :disabled="club.pageNumber >= club.totalPages" @click="club.changePage(1)">Página siguiente</button>
        </nav>
      </div>
    </div>
  </section>
</template>
