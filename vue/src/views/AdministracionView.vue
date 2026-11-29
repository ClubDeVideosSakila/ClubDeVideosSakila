<script setup>
import { useClub } from '../composables/useClub.js';
import FormularioPelicula from '../components/FormularioPelicula.vue';
const club = useClub();
</script>

<template>
  <section class="admin-page section container" aria-labelledby="admin-titulo">
    <header class="page-heading">
      <h1 id="admin-titulo">Administración</h1>
      <p>Actividad de las cuentas del club e inventario de películas.</p>
    </header>
    <p v-if="club.adminMessage" class="notice" role="status">{{ club.adminMessage }}</p>
    <section class="member-panel" aria-labelledby="stats-titulo">
      <div class="admin-section-heading">
        <h2 id="stats-titulo">Estadísticas del club</h2>
        <button class="button button--secondary" type="button" @click="club.loadDashboard" :disabled="club.adminLoading || club.busy">Actualizar</button>
      </div>
      <p v-if="club.adminLoading" role="status">Consultando el club…</p>
      <dl v-if="club.dashboard" class="member-summary">
        <div class="stat-card"><dt>Cuentas registradas</dt><dd>{{ club.dashboard.stats.accounts }}</dd></div>
        <div class="stat-card"><dt>Títulos en catálogo</dt><dd>{{ club.dashboard.movies.filter(m => m.active).length }}</dd></div>
        <div class="stat-card"><dt>Alquileres totales</dt><dd>{{ club.dashboard.stats.rentals }}</dd></div>
        <div class="stat-card"><dt>En préstamo</dt><dd>{{ club.dashboard.stats.active }}</dd></div>
        <div class="stat-card"><dt>Devueltos</dt><dd>{{ club.dashboard.stats.returned }}</dd></div>
        <div class="stat-card"><dt>Multas simuladas</dt><dd>{{ club.money(club.dashboard.stats.fines) }}</dd></div>
      </dl>
    </section>
    <section class="member-panel" aria-labelledby="alta-titulo">
      <h2 id="alta-titulo">{{ club.adminForm.version ? "Editar película" : "Agregar película" }}</h2>
      <FormularioPelicula :user-id="club.user.id" :form="club.adminForm" :disabled="club.busy || club.adminLoading" @guardar="club.changeCatalog(club.adminForm.version ? 'update' : 'add')" @cancelar="club.cancelEdit" />
    </section>
    <section class="member-panel" aria-labelledby="inventario-titulo">
      <h2 id="inventario-titulo">Inventario</h2>
      <div class="form-field"><label for="buscar-inventario">Buscar por título o identificador IMDb</label>
        <input id="buscar-inventario" v-model.trim="club.adminSearch" type="search"></div>
      <p v-if="club.dashboard && !club.inventory.length" class="empty-state">No hay películas que coincidan.</p>
      <ul class="admin-inventory">
        <li v-for="movie in club.inventory" :key="movie.id">
          <div><strong>{{ movie.title }}</strong><small>{{ movie.id }} · {{ movie.copies }} ejemplar{{ movie.copies === 1 ? '' : 'es' }} · {{ movie.active ? 'En catálogo' : 'Retirada' }}</small></div>
          <button v-if="club.pendingRemoval !== movie.id" class="button button--secondary" type="button" :disabled="club.busy || club.adminLoading" @click="club.editMovie(movie)">Editar</button>
          <div v-if="club.pendingRemoval === movie.id" class="admin-confirm">
            <p>¿Retirar «{{ movie.title }}»? Saldrá de los carritos y favoritos. Los alquileres podrán devolverse.</p>
            <button class="button button--secondary" type="button" :disabled="club.busy" @click="club.pendingRemoval = null">Cancelar</button>
            <button class="button button--primary" type="button" :disabled="club.busy" @click="club.changeCatalog('remove', movie)">Confirmar retiro</button>
          </div>
          <button v-else-if="movie.active" class="button button--secondary" type="button" :disabled="club.busy || club.adminLoading" @click="club.pendingRemoval = movie.id">Retirar</button>
          <button v-else class="button button--secondary" type="button" :disabled="club.busy || club.adminLoading" @click="club.changeCatalog('restore', movie)">Restaurar</button>
        </li>
      </ul>
    </section>
  </section>
</template>
