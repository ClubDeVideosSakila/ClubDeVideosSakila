<script setup>
defineProps({ form: { type: Object, required: true }, disabled: Boolean });
const emit = defineEmits(['guardar']);
</script>

<template>
<form class="admin-form" @submit.prevent="emit('guardar')">
                <div class="form-field"><label for="alta-titulo-pelicula">Título</label>
                  <input id="alta-titulo-pelicula" v-model.trim="form.title" maxlength="300" required></div>
                <div class="form-field"><label for="alta-imdb">Identificador IMDb</label>
                  <input id="alta-imdb" v-model.trim="form.id" pattern="tt[0-9]{7,10}" placeholder="tt0111161" maxlength="12" required></div>
                <div class="form-field"><label for="alta-ejemplares">Ejemplares</label>
                  <input id="alta-ejemplares" v-model.number="form.copies" type="number" min="1" max="10000" step="1" required></div>
                <div class="form-field"><label for="alta-anio">Año de estreno (opcional)</label>
                  <input id="alta-anio" v-model.number="form.year" type="number" min="1888" max="9999"></div>
                <div class="form-field"><label for="alta-genero">Géneros (opcional)</label>
                  <input id="alta-genero" v-model.trim="form.genre" placeholder="Drama, Comedia" maxlength="240"></div>
                <div class="form-field"><label for="alta-cartel">URL del cartel (opcional)</label>
                  <input id="alta-cartel" v-model.trim="form.poster" type="url" placeholder="https://…" maxlength="2048"></div>
                <div class="form-field admin-wide"><label for="alta-sinopsis">Sinopsis (opcional)</label>
                  <textarea id="alta-sinopsis" v-model.trim="form.overview" rows="3" maxlength="3000"></textarea></div>
                <div class="admin-wide"><button class="button button--primary" type="submit" :disabled="disabled">Agregar al catálogo</button></div>
              </form>
</template>
