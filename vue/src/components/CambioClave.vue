<script setup>
import { ref } from 'vue';
import { useClub } from '../composables/useClub.js';
const club = useClub();
const actual = ref('');
const nueva = ref('');
const repetida = ref('');
const aviso = ref('');

async function guardar() {
  aviso.value = '';
  if (nueva.value !== repetida.value) {
    aviso.value = 'Las contraseñas nuevas no coinciden.';
    return;
  }
  if (await club.changePassword(actual.value, nueva.value)) {
    actual.value = nueva.value = repetida.value = '';
  }
}
</script>

<template>
  <details class="import-panel">
    <summary>Cambiar contraseña</summary>
    <form class="account-form" @submit.prevent="guardar">
      <fieldset :disabled="club.busy || club.authBusy">
        <div class="form-field"><label for="clave-actual">Contraseña actual</label>
          <input id="clave-actual" type="password" autocomplete="current-password" v-model="actual" required maxlength="128"></div>
        <div class="form-field"><label for="clave-nueva">Nueva contraseña (10 a 128 caracteres)</label>
          <input id="clave-nueva" type="password" autocomplete="new-password" v-model="nueva" required minlength="10" maxlength="128"></div>
        <div class="form-field"><label for="clave-repetida">Repite la nueva contraseña</label>
          <input id="clave-repetida" type="password" autocomplete="new-password" v-model="repetida" required minlength="10" maxlength="128"></div>
        <p v-if="aviso" role="alert">{{ aviso }}</p>
        <button class="button button--secondary" type="submit">Guardar contraseña</button>
      </fieldset>
    </form>
  </details>
</template>
