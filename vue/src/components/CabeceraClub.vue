<script setup>
import { useClub } from '../composables/useClub.js';
const club = useClub();
</script>

<template>
  <header class="site-header" id="arriba">
          <div class="container header-inner">
            <a class="brand" href="#/inicio" :aria-current="club.page === 'index' ? 'page' : null" aria-label="Sakila, inicio">
              <span class="brand-mark">
                <svg class="icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <rect x="3" y="4" width="18" height="16" rx="2"/>
                  <path d="M7 4v16M17 4v16M3 8h4M3 16h4M17 8h4M17 16h4M7 12h10"/>
                </svg>
              </span>
              <span class="brand-text"><strong>Sakila</strong><small>Club de Videos</small></span>
            </a>

            <nav class="primary-nav" aria-label="Navegación principal">
              <ul>
                <li><a href="#/inicio" :aria-current="club.page === 'index' ? 'page' : null">Inicio</a></li>
                <li><a href="#/catalogo" :aria-current="['catalogo', 'pelicula'].includes(club.page) ? 'page' : null">Catálogo</a></li>
                <li><a href="#/favoritos" :aria-current="club.page === 'favoritos' ? 'page' : null">Favoritos</a></li>
                <li><a href="#/mi-club" :aria-current="club.page === 'mi-club' ? 'page' : null">Mi club</a></li>
                <li><a href="#/ayuda" :aria-current="club.page === 'ayuda' ? 'page' : null">Ayuda</a></li>
                <li v-if="club.isAdmin"><a href="#/admin" :aria-current="club.page === 'admin' ? 'page' : null">Administración</a></li>
                <li><a href="#/cuenta" :aria-current="club.page === 'cuenta' ? 'page' : null">{{ club.user ? 'Mi cuenta' : 'Iniciar sesión' }}</a></li>
              </ul>
            </nav>

            <a class="header-cart" href="#/carrito" :aria-current="club.page === 'carrito' ? 'page' : null">
              <svg class="icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M5 7h14l1 14H4L5 7Z"/>
                <path d="M8 8V6a4 4 0 0 1 8 0v2"/>
              </svg>
              <span>Mi carrito</span>
              <span class="cart-count" :aria-label="club.cartCount + ' películas'" v-text="club.cartCount"></span>
            </a>
          </div>
        </header>
</template>
