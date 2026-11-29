<script setup>
import { useClub } from '../composables/useClub.js';
const club = useClub();
</script>

<template>
            <section class="member section container" id="mi-club" aria-labelledby="club-titulo">
              <header class="page-heading">
                <p class="eyebrow">Bienvenido a tu espacio</p>
                <h1 id="club-titulo">Tu vida entre películas.</h1>
                <p>Tus alquileres, tus próximas devoluciones y todas las historias que ya disfrutaste.</p>
              </header>

              
  <nav class="member-nav" aria-label="Secciones del socio">
                <ul>
                  <li><a href="#/mi-club?seccion=pendientes">Pendientes de devolución</a></li>
                  <li><a href="#/mi-club?seccion=historial">Historial de alquileres</a></li>
                  <li><a href="#/mi-club?seccion=multas">Multas simuladas</a></li>
                  <li><a href="#/favoritos" :aria-current="club.page === 'favoritos' ? 'page' : null">Mis favoritos</a></li>
                </ul>
              </nav>

              <dl class="member-summary" aria-label="Resumen de actividad">
                <div class="stat-card"><dt>Alquileres activos</dt><dd><output id="socio-alquileres">{{ club.activeRentals.length }}</output></dd></div>
                <div class="stat-card"><dt>Devoluciones vencidas</dt><dd><output id="socio-vencidos">{{ club.lateCount }}</output></dd></div>
                <div class="stat-card"><dt>Películas favoritas</dt><dd><output id="socio-favoritos">{{ club.state.favorites.length }}</output></dd></div>
                <div class="stat-card"><dt>Multas simuladas</dt><dd><output id="socio-multas">{{ club.money(club.finesTotal) }}</output></dd></div>
              </dl>

              <section class="member-panel" id="pendientes" aria-labelledby="pendientes-titulo">
                <header>
                  <h2 id="pendientes-titulo">Pendientes de devolución</h2>
                  <p>Consulta las fechas límite y registra las devoluciones de tus alquileres activos.</p>
                </header>
                <p class="empty-state" id="pendientes-vacio" v-if="!club.activeRentals.length">No tienes películas pendientes de devolución.</p>

                <ul class="rental-list" id="lista-pendientes" aria-label="Alquileres pendientes de devolución" v-else>
                  <li v-for="rental in club.activeRentals" :key="rental.id">
                    <article class="rental-card">
                      <h3><a :href="club.movieUrl(rental.movie)">{{ rental.movie.title }}</a></h3>
                      <dl>
                        <dt>Fecha de alquiler</dt><dd><time :datetime="rental.startDate">{{ club.displayDate(rental.startDate) }}</time></dd>
                        <dt>Fecha límite</dt><dd><time :datetime="rental.dueDate">{{ club.displayDate(rental.dueDate) }}</time></dd>
                        <dt>Estado</dt><dd :class="{ 'field-error': club.lateDays(rental) > 0 }">{{ club.rentalStatus(rental) }}</dd>
                        <dt>Importe del alquiler</dt><dd>{{ club.money(rental.totalCents) }}</dd>
                        <dt>Multa simulada</dt><dd>{{ club.money(club.feeFor(rental)) }}</dd>
                      </dl>
                      <button type="button" @click="club.returnRental(rental.id)" :aria-label="'Registrar devolución de ' + rental.movie.title">Registrar devolución</button>
                    </article>
                  </li>
                </ul>
              </section>

              <section class="member-panel" id="historial" aria-labelledby="historial-titulo">
                <header>
                  <h2 id="historial-titulo">Historial de alquileres</h2>
                  <p>Las películas devueltas y el detalle de cada préstamo, en un solo lugar.</p>
                </header>
                <p class="empty-state" id="historial-vacio" v-if="!club.completedRentals.length">Todavía no hay alquileres finalizados en tu historial.</p>

                <ol class="history-list" id="lista-historial" aria-label="Historial de alquileres" v-else>
                  <li v-for="rental in club.completedRentals" :key="rental.id">
                    <article class="history-card">
                      <h3><a :href="club.movieUrl(rental.movie)">{{ rental.movie.title }}</a></h3>
                      <dl>
                        <dt>Referencia</dt><dd>{{ rental.id }}</dd>
                        <dt>Fecha de alquiler</dt><dd><time :datetime="rental.startDate">{{ club.displayDate(rental.startDate) }}</time></dd>
                        <dt>Fecha de devolución</dt><dd><time :datetime="rental.returnedDate">{{ club.displayDate(rental.returnedDate) }}</time></dd>
                        <dt>Días de préstamo</dt><dd>{{ rental.days }}</dd>
                        <dt>Importe del alquiler</dt><dd>{{ club.money(rental.totalCents) }}</dd>
                        <dt>Recargo simulado</dt><dd>{{ club.money(club.feeFor(rental)) }}</dd>
                        <dt>Estado</dt><dd>{{ club.rentalStatus(rental) }}</dd>
                      </dl>
                    </article>
                  </li>
                </ol>
              </section>

              <section class="member-panel" id="multas" aria-labelledby="multas-titulo">
                <header>
                  <h2 id="multas-titulo">Multas simuladas</h2>
                  <p>Los recargos por devoluciones fuera de plazo son simulaciones y no generan pagos reales.</p>
                </header>
                <p class="empty-state" id="multas-vacio" v-if="!club.fines.length">No tienes multas registradas.</p>

                <ul class="fine-list" id="lista-multas" aria-label="Detalle de multas simuladas" v-else>
                  <li v-for="rental in club.fines" :key="rental.id">
                    <article class="fine-card">
                      <h3>{{ rental.movie.title }}</h3>
                      <dl>
                        <dt>Fecha límite</dt><dd><time :datetime="rental.dueDate">{{ club.displayDate(rental.dueDate) }}</time></dd>
                        <dt>Días de retraso</dt><dd>{{ club.lateDays(rental) }}</dd>
                        <dt>Recargo diario</dt><dd>{{ club.money(club.policies.lateFeeCents) }}</dd>
                        <dt>Importe simulado</dt><dd>{{ club.money(club.feeFor(rental)) }}</dd>
                        <dt>Estado</dt><dd>{{ rental.returnedDate ? 'Importe cerrado al devolver' : 'Pendiente de devolución' }}</dd>
                      </dl>
                      <a v-if="!rental.returnedDate" href="#/mi-club?seccion=pendientes">Revisar devolución pendiente</a>
                    </article>
                  </li>
                </ul>

                <p>Total de recargos simulados: <output id="multas-total">{{ club.money(club.finesTotal) }}</output></p>
                <details class="help-item">
                  <summary>¿Cómo se calculan los recargos?</summary>
                  <p>Se suman {{ club.money(club.policies.lateFeeCents) }} por cada día de calendario posterior a la fecha límite, usando la hora de Bolivia. Al registrar la devolución, el recargo deja de aumentar. Estos importes son únicamente una simulación.</p>
                </details>
              </section>
            </section>
</template>
