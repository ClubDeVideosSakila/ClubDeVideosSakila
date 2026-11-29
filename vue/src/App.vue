<script setup>
import { provide } from 'vue';
import { createClub, clubKey } from './composables/useClub.js';
import CabeceraClub from './components/CabeceraClub.vue';
import PieClub from './components/PieClub.vue';
import InicioView from './views/InicioView.vue';
import CatalogoView from './views/CatalogoView.vue';
import FichaView from './views/FichaView.vue';
import CarritoView from './views/CarritoView.vue';
import MiClubView from './views/MiClubView.vue';
import AdministracionView from './views/AdministracionView.vue';
import FavoritosView from './views/FavoritosView.vue';
import AyudaView from './views/AyudaView.vue';
import CuentaView from './views/CuentaView.vue';

const props = defineProps({ services: Object });
const club = createClub(props.services);
provide(clubKey, club);
defineExpose({ club });
</script>

<template>
  <a class="skip-link" href="#contenido" @click.prevent="club.focusSection('contenido')">Saltar al contenido principal</a>

        <CabeceraClub />

        <div v-show="club.notice" class="container app-message" role="status" aria-live="polite">
          {{ club.notice }}
          <button type="button" @click="club.notice = ''" aria-label="Cerrar mensaje">Cerrar</button>
        </div>
      <div class="club-status container"><span><span class="status-dot" aria-hidden="true"></span>{{ club.sessionLoading ? 'Conectando con tu club…' : club.user ? 'Hola, ' + club.user.name + ' · Cuenta conectada' : 'Modo invitado · Tus datos quedan en este navegador' }}</span><a href="#/cuenta">{{ club.user ? 'Gestionar cuenta' : 'Iniciar sesión o crear cuenta' }}</a></div>

        <div v-if="club.storageWarning" class="container notice storage-notice" role="status">{{ club.storageWarning }}</div>

        <main class="site-main" id="contenido" tabindex="-1">

          <InicioView v-if="club.page === 'index'" />

          <CatalogoView v-if="club.page === 'catalogo'" />

          <FichaView v-if="club.page === 'pelicula'" />

          <CarritoView v-if="club.page === 'carrito'" />

          <MiClubView v-if="club.page === 'mi-club'" />

          <AdministracionView v-if="club.page === 'admin' && club.isAdmin" />

          <FavoritosView v-if="club.page === 'favoritos'" />
        <AyudaView v-if="club.page === 'ayuda'" />

        <CuentaView v-if="club.page === 'cuenta'" />
        </main>

        <PieClub />
</template>
