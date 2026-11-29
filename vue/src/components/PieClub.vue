<script setup>
import { useClub } from '../composables/useClub.js';
const club = useClub();
</script>

<template>
  <footer class="site-footer">
          <div class="container footer-inner">
            <nav aria-label="Navegación del pie de página">
              <ul>
                <li><a href="#/catalogo" :aria-current="['catalogo', 'pelicula'].includes(club.page) ? 'page' : null">Catálogo</a></li>
                <li><a href="#/mi-club" :aria-current="club.page === 'mi-club' ? 'page' : null">Mi club</a></li>
                <li><a href="#/ayuda" :aria-current="club.page === 'ayuda' ? 'page' : null">Ayuda</a></li>
                <li v-if="club.isAdmin"><a href="#/admin" :aria-current="club.page === 'admin' ? 'page' : null">Administración</a></li>
                <li><a href="#arriba" @click.prevent="club.focusSection('arriba')">Volver arriba ↑</a></li>
              </ul>
            </nav>
          </div>

          <div class="container footer-bottom">
            <p><small>Proyecto académico · Tecnologías Web I (SIS-214)</small></p>
            <p><small>Datos de películas: <a href="https://www.stremio.com/" target="_blank" rel="noopener noreferrer">Cinemeta</a>. Hecho para quienes aman el cine.</small></p>
          </div>
        </footer>
</template>
