<script setup>
import { useClub } from '../composables/useClub.js';
import CambioClave from '../components/CambioClave.vue';
import { apiOrigin, beginAccess } from '../api/acceso-pages.js';
const club = useClub();
async function abrir(mode) {
  try { await beginAccess(mode); }
  catch { club.accountMessage = 'Habilita el almacenamiento de esta pestaña y vuelve a intentarlo.'; }
}
function probarCuenta(rol) {
  club.authMode = 'login';
  club.auth = { name: '', email: rol + '@sakila.test', password: 'SakilaDemo123' };
  return club.authenticate();
}
</script>

<template>
  <section class="container section account-layout" aria-labelledby="cuenta-titulo">
    <div class="account-story"><p class="eyebrow">Más que una lista de películas</p><h1 id="cuenta-titulo">Tu nombre.<br>Tus películas.<br><em>Tu club.</em></h1><p>Guarda tus próximas historias y encuentra tus alquileres al volver. Un espacio para tu forma de vivir el cine.</p><div class="membership-card"><span>SAKILA / CINE CLUB</span><strong>{{ club.user ? club.user.name : 'La siguiente historia es tuya.' }}</strong><small>{{ club.isAdmin ? 'ADMINISTRADOR' : club.user ? 'SOCIO · CUENTA CONECTADA' : 'DESCUBRE · GUARDA · DISFRUTA' }}</small></div></div>
    <div class="account-panel">
      <p v-if="club.sessionLoading" role="status">Comprobando tu sesión…</p>
      <template v-else-if="club.user">
        <p class="eyebrow">Bienvenido de vuelta</p><h2>{{ club.user.name }}</h2><p class="account-email">{{ club.user.email }}</p>
        <dl class="account-stats"><div><dt>En tu lista</dt><dd>{{ club.state.favorites.length }}</dd></div><div><dt>En préstamo</dt><dd>{{ club.activeRentals.length }}</dd></div><div><dt>Historias vividas</dt><dd>{{ club.completedRentals.length }}</dd></div></dl>
        <a class="button button--primary" href="#/mi-club">Ir a mis alquileres →</a>
        <a v-if="club.isAdmin" class="button button--secondary" href="#/admin">Administrar el club</a>
        <div v-if="club.guestItems" class="import-panel"><h3>Trae tu selección contigo</h3><p>Puedes incorporar el carrito y los favoritos de invitado a esta cuenta. Los préstamos de demostración no se importan.</p><button type="button" @click="club.importGuest" :disabled="club.busy || club.authBusy">Incorporar mi selección</button></div>
        <button v-if="apiOrigin" type="button" class="button button--secondary" @click="abrir('password')">Cambiar contraseña</button>
        <CambioClave v-else />
        <button type="button" class="logout-button" @click="club.logout" :disabled="club.busy || club.authBusy">Cerrar sesión</button>
      </template>
      <template v-else>
        <section v-if="apiOrigin" class="import-panel" aria-label="Acceso al club">
          <h2>Mi cuenta</h2>
          <button class="button button--primary" type="button" @click="abrir('login')">Iniciar sesión</button>
          <button class="button button--secondary" type="button" @click="abrir('register')">Crear cuenta</button>
        </section>
        <template v-else>
        <section v-if="club.demo" class="import-panel" aria-label="Cuentas de demostración">
          <h2>Probar el club</h2>
          <p>Los datos de las cuentas de prueba se reinician al cerrar el servidor.</p>
          <button class="button button--primary" type="button" :disabled="club.authBusy" @click="probarCuenta('admin')">Probar como administrador</button>
          <button class="button button--secondary" type="button" :disabled="club.authBusy" @click="probarCuenta('socio')">Probar como socio</button>
        </section>
        <div class="auth-tabs" role="group" aria-label="Acceso al club"><button type="button" :aria-pressed="club.authMode === 'login'" @click="club.authMode = 'login'" :disabled="club.authBusy">Iniciar sesión</button><button type="button" :aria-pressed="club.authMode === 'register'" @click="club.authMode = 'register'" :disabled="club.authBusy">Crear cuenta</button></div>
        <h2>{{ club.authMode === 'login' ? 'Tu próxima sesión empieza aquí.' : 'Hazte un lugar en el club.' }}</h2>
        <form @submit.prevent="club.authenticate" class="account-form">
          <fieldset :disabled="club.authBusy || !club.accountReady"><legend class="sr-only">Datos de acceso</legend>
            <div class="form-field" v-if="club.authMode === 'register'"><label for="socio-nombre">Tu nombre</label><input id="socio-nombre" v-model.trim="club.auth.name" autocomplete="name" minlength="2" maxlength="80" required></div>
            <div class="form-field"><label for="socio-email">Correo electrónico</label><input id="socio-email" v-model.trim="club.auth.email" type="email" autocomplete="email" maxlength="254" placeholder="tu@correo.com" required></div>
            <div class="form-field"><label for="socio-password">Contraseña</label><input id="socio-password" v-model="club.auth.password" type="password" :autocomplete="club.authMode === 'register' ? 'new-password' : 'current-password'" minlength="10" maxlength="128" aria-describedby="password-hint" required><small id="password-hint">Entre 10 y 128 caracteres.</small></div>
            <button class="button button--primary" type="submit">{{ club.authBusy ? 'Conectando…' : club.authMode === 'login' ? 'Entrar al club →' : 'Crear mi cuenta →' }}</button>
          </fieldset>
        </form></template><p class="account-footnote">Sin cobros reales. Tu cuenta conserva tus selecciones y alquileres en el servidor del club.</p>
      </template>
      <p v-if="club.accountMessage" class="notice account-notice" role="status">{{ club.accountMessage }}</p>
    </div>
  </section>
</template>
