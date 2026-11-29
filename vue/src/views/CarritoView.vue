<script setup>
import { useClub } from '../composables/useClub.js';
const club = useClub();
</script>

<template>
  <section class="cart section container" id="carrito" aria-labelledby="carrito-titulo">
    <header class="page-heading">
      <p class="eyebrow">Tu próxima sesión</p>
      <h1 id="carrito-titulo">Mi carrito.</h1>
      <p>Un lugar para reunir las historias que quieres llevarte a casa.</p>
    </header>

    <form class="cart-form cart-layout" id="formulario-carrito" aria-describedby="reserva-ayuda" @submit.prevent="club.checkout">
      <div class="cart-content">
        <p class="status-label" id="carrito-estado" role="status" aria-atomic="true">{{ club.cartCount ? club.cartCount + ' películas en tu carrito.' : 'No hay películas en el carrito.' }}</p>

        <div class="empty-state" id="carrito-vacio" v-if="!club.cartCount">
          <h2>Tu noche de cine aún tiene espacio.</h2>
          <p>Explora el catálogo y añade las películas que quieres reservar.</p>
          <a class="button button--secondary" href="#/catalogo">Explorar películas</a>
        </div>

        <fieldset class="cart-items" v-else>
          <legend>Películas y días de préstamo</legend>
          <ul class="cart-list" id="lista-carrito" aria-label="Películas de la reserva">
            <li class="cart-list__item" v-for="item in club.state.cart" :key="item.movie.id">
              <article class="cart-item">
                <h2><a :href="club.movieUrl(item.movie)">{{ item.movie.title }}</a></h2>
                <p>Tarifa por día: {{ club.money(club.policies.dailyRateCents) }}</p>
                <div class="form-field">
                  <label :for="'dias-' + item.movie.id">Días de préstamo para {{ item.movie.title }}</label>
                  <input type="number" :id="'dias-' + item.movie.id" :name="'dias-' + item.movie.id" min="1" max="30" step="1" inputmode="numeric" required :value="club.cartDays[item.movie.id] ?? item.days" @input="club.updateCartDays(item.movie.id, $event.target.value)" :aria-invalid="!club.validDays(club.cartDays[item.movie.id] ?? item.days)" :aria-describedby="'validacion-' + item.movie.id">
                  <p :id="'validacion-' + item.movie.id" :class="{ 'field-error': !club.validDays(club.cartDays[item.movie.id] ?? item.days) }">Elige un número entero de 1 a 30 días.</p>
                </div>
                <p v-if="club.validDays(club.cartDays[item.movie.id] ?? item.days)">Devolución prevista: <time :datetime="club.dueFor(club.cartDays[item.movie.id] ?? item.days)">{{ club.displayDate(club.dueFor(club.cartDays[item.movie.id] ?? item.days)) }}</time></p>
                <p>Importe: <output :for="'dias-' + item.movie.id">{{ club.validDays(club.cartDays[item.movie.id] ?? item.days) ? club.money(club.amount(club.cartDays[item.movie.id] ?? item.days)) : 'Por revisar' }}</output></p>
                <button type="button" @click="club.removeFromCart(item.movie.id)" :aria-label="'Quitar del carrito: ' + item.movie.title">Quitar del carrito</button>
              </article>
            </li>
          </ul>
          <button type="button" @click="club.clearCart">Vaciar carrito</button>
        </fieldset>
      </div>

      <section class="cart-summary" aria-labelledby="resumen-titulo">
        <h2 id="resumen-titulo">Resumen de la reserva</h2>
        <dl>
          <dt>Películas seleccionadas</dt><dd><output id="carrito-cantidad">{{ club.cartCount }}</output></dd>
          <dt>Subtotal de alquileres</dt><dd><output id="carrito-subtotal">{{ club.cartCount && club.checkoutInvalid ? 'Por revisar' : club.money(club.cartTotal) }}</output></dd>
          <dt>Total de la reserva</dt><dd><output id="carrito-total">{{ club.cartCount && club.checkoutInvalid ? 'Por revisar' : club.money(club.cartTotal) }}</output></dd>
        </dl>

        <p id="reserva-ayuda">Alquiler: {{ club.money(club.policies.dailyRateCents) }} por día, entre 1 y 30 días. Recargo simulado: {{ club.money(club.policies.lateFeeCents) }} por día de retraso. Esta demostración no realiza cobros.</p>

        <div class="form-field reservation-email-field">
          <label for="correo-reserva">Correo electrónico para recibir el comprobante</label>
          <input type="email" id="correo-reserva" name="correo_cliente" v-model.trim="club.customerEmail" autocomplete="email" maxlength="254" placeholder="nombre@correo.com" required aria-describedby="correo-reserva-ayuda">
          <p id="correo-reserva-ayuda">{{ club.demo ? 'En la demo puedes descargar el comprobante de prueba.' : 'Te enviaremos el resumen de tu reserva a esta dirección.' }}</p>
        </div>

        <button class="button button--primary" type="submit" :disabled="club.checkoutInvalid || club.cartCount === 0">Confirmar reserva</button>
        <a class="text-link" href="#/catalogo" :aria-current="['catalogo', 'pelicula'].includes(club.page) ? 'page' : null">Seguir explorando</a>
      </section>
    </form>

    <section class="reservation-confirmation" id="reserva-confirmada" aria-labelledby="confirmacion-titulo" v-if="club.lastReservation">
      <h2 id="confirmacion-titulo" tabindex="-1">Reserva registrada</h2>
      <p>{{ club.lastReservation.count }} películas reservadas por {{ club.money(club.lastReservation.totalCents) }}. Puedes consultar las fechas de devolución en Mi club.</p>
      <p class="reservation-email-status" role="status" aria-live="polite">{{ club.emailStatus }}</p>
      <div class="reservation-actions">
        <button class="button button--secondary" type="button" @click="club.downloadLastReservation">Descargar comprobante PDF</button>
        <a href="#/mi-club?seccion=pendientes">Consultar mis devoluciones</a>
      </div>
    </section>
  </section>
</template>
