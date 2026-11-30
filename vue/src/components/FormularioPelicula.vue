<script setup>
import { onBeforeUnmount, ref, watch } from 'vue';
import { buscarFicha } from '../api/peliculas.ts';

// El padre entrega el formulario y el estado de bloqueo; este componente emite guardar o cancelar.
const props = defineProps({
  form: { type: Object, required: true },
  userId: { type: String, required: true },
  disabled: Boolean
});
const emit = defineEmits(['guardar', 'cancelar']);
// Estado temporal de la consulta; version permite descartar respuestas de búsquedas anteriores.
const buscando = ref(false);
const aviso = ref('');
let version = 0;

// Invalida la búsqueda al cambiar el formulario o desmontar el componente.
function cancelarBusqueda() {
  version++;
  buscando.value = false;
  aviso.value = '';
}
watch(() => [props.form, props.form.id, props.userId], cancelarBusqueda, { flush: 'sync' });
onBeforeUnmount(cancelarBusqueda);

// Valida el IMDb y completa desde Cinemeta solo los campos que no fueron editados durante la consulta.
async function buscar() {
  const form = props.form;
  if (!/^tt\d{7,10}$/.test(form.id)) {
    aviso.value = 'Introduce un código IMDb válido, por ejemplo tt0107290.';
    return;
  }
  const consulta = ++version;
  const antes = { ...form };
  buscando.value = true;
  aviso.value = 'Consultando Cinemeta…';
  try {
    const movie = await buscarFicha(form.id, props.userId);
    if (consulta !== version) return;
    const campos = { title: movie.title, year: movie.year ?? '', genre: movie.genres.join(', '),
      poster: movie.poster || '', overview: movie.overview || '' };
    for (const [campo, valor] of Object.entries(campos)) {
      if (form[campo] === antes[campo]) form[campo] = valor;
    }
    form.sourceMovie = movie;
    aviso.value = 'Revisa los datos y guarda la película cuando estén correctos.';
  } catch (error) {
    if (consulta === version) aviso.value = error.message;
  } finally {
    if (consulta === version) buscando.value = false;
  }
}
</script>

<template>
  <form class="admin-form" @submit.prevent="emit('guardar')">
    <!-- El navegador valida los campos requeridos, formatos y límites definidos en cada control. -->
    <div class="form-field">
      <label for="alta-imdb">Identificador IMDb</label>
      <input id="alta-imdb" v-model.trim="form.id" :readonly="Boolean(form.version)" pattern="tt[0-9]{7,10}" placeholder="tt0107290" maxlength="12" required>
    </div>
    <div class="form-field">
      <button type="button" class="button button--secondary" :disabled="disabled || buscando" @click="buscar">Buscar en Cinemeta</button>
    </div>
    <p v-if="aviso" class="admin-wide" role="status">{{ aviso }}</p>
    <div class="form-field">
      <label for="alta-titulo-pelicula">Título</label>
      <input id="alta-titulo-pelicula" v-model.trim="form.title" maxlength="300" required>
    </div>
    <div class="form-field">
      <label for="alta-ejemplares">Total de ejemplares</label>
      <input id="alta-ejemplares" v-model.number="form.copies" type="number" :min="form.version ? 0 : 1" max="10000" step="1" required>
    </div>
    <div class="form-field">
      <label for="alta-anio">Año de estreno (opcional)</label>
      <input id="alta-anio" v-model.number="form.year" type="number" min="1888" max="9999">
    </div>
    <div class="form-field">
      <label for="alta-genero">Géneros (opcional)</label>
      <input id="alta-genero" v-model.trim="form.genre" placeholder="Drama, Comedia" maxlength="1800">
    </div>
    <div class="form-field">
      <label for="alta-cartel">URL del cartel (opcional)</label>
      <input id="alta-cartel" v-model.trim="form.poster" type="url" placeholder="https://…" maxlength="2048">
    </div>
    <div class="form-field admin-wide">
      <label for="alta-sinopsis">Sinopsis (opcional)</label>
      <textarea id="alta-sinopsis" v-model.trim="form.overview" rows="3" maxlength="10000"></textarea>
    </div>
    <div class="admin-wide">
      <button class="button button--primary" type="submit" :disabled="disabled || buscando">{{ form.version ? 'Guardar cambios' : 'Agregar al catálogo' }}</button>
      <button v-if="form.version" type="button" class="button button--secondary" :disabled="disabled" @click="emit('cancelar')">Cancelar edición</button>
    </div>
  </form>
</template>
