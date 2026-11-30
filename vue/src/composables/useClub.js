import { computed, inject, nextTick, onBeforeUnmount, onMounted, reactive, watch } from 'vue'
import * as D from '../../../shared/domain.mjs'
import * as cinemeta from '../../../shared/cinemeta.mjs'
import * as guestStore from '../stores/invitado.mjs'
import * as remoteStore from '../api/club.js'
import * as receipt from '../comprobantes.js'
import { readRoute, titles } from '../router/index.ts'

export const clubKey = Symbol('club')
export const useClub = () => inject(clubKey)

// Construye el estado y las acciones compartidas por las vistas de la aplicación.
export function createClub({ api: API = cinemeta, remote = remoteStore } = {}) {
  const startup = document.getElementById('app-loading')
  const emptyMovieForm = () => ({ id: '', title: '', copies: 5, year: '', genre: '', overview: '', poster: '' });
  const initial = readRoute();
  const page = initial.page;
  const query = initial.query;

  const normalize = value =>
    String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase("es")
      .trim();

  const genreValue = value => normalize(value).replace(/\s+/g, "-");

  let storage;

  // Si el navegador bloquea localStorage, el almacén invitado puede operar solo en memoria.
  try {
    storage = window.localStorage;
  } catch {
    storage = null;
  }

  // Invitados usan almacenamiento local; las cuentas conectadas cambian al almacén remoto.
  const localStore = guestStore.createStore(storage);
  let store = localStore;
  let unsubscribe;
  let clock;
  let requestVersion = 0;
  let storageListener;
  let visibilityListener;
  let routeListener;

  // Estado reactivo compartido: sesión, pantalla actual, catálogo y datos de la interfaz.
  const club = reactive({
    page,
    user: null,
    accountReady: false,
    demo: false,
    remoteCatalog: Boolean(remote) && location.protocol !== "file:",
    sessionLoading: Boolean(remote),
    accountMessage: '',
    authMode: 'login',
    auth: { name: '', email: '', password: '' },
    authBusy: false,
    busy: false,
    movieId: query.get("id") || "",
    state: store.getState(),
    policies: D.POLICY,
    movies: [],
    availability: {},
    detailMovie: null,
    loading: ["catalogo", "pelicula"].includes(page),
    error: "",
    notice: "",
    apiWarning: "",
    storageWarning: store.getWarning(),

    filters: {
      search: query.get("buscar") || "",
      genre: query.get("genero") || "",
      certification: "",
      sort: "titulo-asc"
    },

    pageNumber: 1,
    pageSize: 12,
    selectedDays: "3",
    cartDays: Object.fromEntries(
      store.getState().cart.map(item => [item.movie.id, String(item.days)])
    ),
    imageErrors: {},
    today: D.dateKey(),
    lastReservation: null,

    customerEmail: "",
    emailStatus: "",

    dashboard: null,
    adminSearch: '',
    adminMessage: '',
    adminLoading: false,
    adminForm: emptyMovieForm(),
    pendingRemoval: null
  });

  // Valores derivados que Vue recalcula cuando cambia el estado reactivo.
  Object.assign(club, {
    featuredMovies: computed(() => { return club.movies.slice(0, 6); }),
    recommendations: computed(() => {
      const genres = new Set(club.state.favorites.flatMap(movie => movie.genres));
      return club.movies.filter(movie => !club.isRented(movie.id)).slice().sort((a, b) => {
        const score = movie => movie.genres.filter(genre => genres.has(genre)).length;
        return score(b) - score(a) || (b.year || 0) - (a.year || 0);
      }).slice(0, 4);
    }),
    guestItems: computed(() => { const state = localStore.getState(); return state.cart.length + state.favorites.length; }),
    availableGenres: computed(() => {
      return [...new Set(club.movies.flatMap(movie => movie.genres))]
        .sort((a, b) => a.localeCompare(b, "es"));
    }),
    // Combina búsqueda, género y clasificación; luego ordena el resultado del catálogo.
    filteredMovies: computed(() => {
      const search = normalize(club.filters.search);

      const filtered = club.movies.filter(movie => {
        const matchesSearch =
          !search ||
          normalize([movie.title, movie.originalTitle, ...movie.cast].join(" "))
            .includes(search);

        const matchesGenre =
          !club.filters.genre ||
          movie.genres.some(genre => genreValue(genre) === club.filters.genre);

        const classification = club.filters.certification;
        const known = ["G", "PG", "PG-13", "R", "NC-17"].includes(movie.certification);

        const matchesClassification =
          !classification ||
          (classification === "sin-clasificar" ? !known : movie.certification === classification);

        return matchesSearch && matchesGenre && matchesClassification;
      });

      return filtered.sort((a, b) => {
        if (club.filters.sort === "estreno-desc") {
          return (b.year || 0) - (a.year || 0) || a.title.localeCompare(b.title, "es");
        }

        if (club.filters.sort === "duracion-asc") {
          return (a.runtime || Infinity) - (b.runtime || Infinity) || a.title.localeCompare(b.title, "es");
        }

        return a.title.localeCompare(b.title, "es");
      });
    }),
    pagedMovies: computed(() => {
      return club.filteredMovies.slice(
        (club.pageNumber - 1) * club.pageSize,
        club.pageNumber * club.pageSize
      );
    }),
    totalPages: computed(() => {
      return Math.max(1, Math.ceil(club.filteredMovies.length / club.pageSize));
    }),
    currentMovie: computed(() => {
      return club.detailMovie;
    }),
    trailerEmbed: computed(() => {
      const trailer = club.currentMovie?.trailer;

      if (!trailer) return "";

      try {
        const url = new URL(trailer);

        if (url.protocol !== "https:") return "";

        const id = url.hostname === "youtu.be"
          ? url.pathname.slice(1)
          : ["www.youtube.com", "youtube.com"].includes(url.hostname)
            ? url.searchParams.get("v")
            : "";

        return /^[\w-]{11}$/.test(id || "")
          ? `https://www.youtube-nocookie.com/embed/${id}`
          : "";

      } catch {
        return "";
      }
    }),
    cartCount: computed(() => {
      return club.state.cart.length;
    }),
    cartTotal: computed(() => {
      return club.state.cart.reduce(
        (total, item) => total + club.amount(club.cartDays[item.movie.id] ?? item.days),
        0
      );
    }),
    checkoutInvalid: computed(() => {
      return club.busy || club.sessionLoading || !club.cartCount || club.state.cart.some(item => !club.validDays(club.cartDays[item.movie.id] ?? item.days) || club.isRented(item.movie.id));
    }),
    activeRentals: computed(() => {
      return club.state.rentals
        .filter(rental => !rental.returnedDate)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    }),
    completedRentals: computed(() => {
      return club.state.rentals
        .filter(rental => rental.returnedDate)
        .sort((a, b) => b.returnedDate.localeCompare(a.returnedDate));
    }),
    lateCount: computed(() => {
      return club.activeRentals.filter(rental => club.lateDays(rental) > 0).length;
    }),
    fines: computed(() => {
      return club.state.rentals.filter(rental => club.feeFor(rental) > 0);
    }),
    finesTotal: computed(() => {
      return club.fines.reduce((sum, rental) => sum + club.feeFor(rental), 0);
    }),
    isAdmin: computed(() => { return club.user?.role === 'admin'; }),
    inventory: computed(() => {
      const term = normalize(club.adminSearch);
      return (club.dashboard?.movies || []).filter(movie => normalize(movie.title + ' ' + movie.id).includes(term));
    })
  });

  Object.assign(club, {
    // Cambia la fuente de persistencia y sincroniza el estado activo con sus suscriptores.
    switchStore(next) {
      unsubscribe?.();
      store = next;
      club.cartDays = {};
      club.lastReservation = null;
      club.acceptState(store.getState());
      unsubscribe = store.subscribe(state => club.acceptState(state));
    },

    // Recupera la sesión del servidor y selecciona el almacén de invitado o el de la cuenta.
    async restoreSession() {
      if (!remote) { club.sessionLoading = false; return; }
      try {
        const result = await remote.request('session');
        club.accountReady = result.configured;
        club.demo = result.demo === true;
        const changed = club.user?.id !== result.user?.id;
        club.user = result.user;
        if (changed) {
          club.customerEmail = result.user?.email || '';
          club.emailStatus = '';
          club.adminMessage = '';
          club.pendingRemoval = null;
          club.adminForm = emptyMovieForm();
          club.dashboard = null;
          club.switchStore(result.user ? remote.createStore(result.state, result.user.id) : localStore);
        }
        if (!result.configured) club.accountMessage = 'Las cuentas estarán disponibles cuando conectes PostgreSQL. Puedes usar el modo invitado.';
      } catch (error) {
        if (error.status === 404) club.remoteCatalog = false;
        club.accountMessage = 'No se pudo conectar con el servidor de cuentas. Inicia el proyecto con npm start y revisa la conexión a PostgreSQL.';
      }
      finally { club.sessionLoading = false; }
    },

    // Inicia sesión o registra una cuenta y conecta su estado persistido en el servidor.
    async authenticate() {
      if (club.authBusy || club.busy || !club.accountReady) return;
      club.authBusy = true;
      club.accountMessage = '';
      try {
        const result = await remote.request(club.authMode, club.auth);
        club.user = result.user;
        club.customerEmail = result.user.email;
        club.auth.password = '';
        club.switchStore(remote.createStore(result.state, result.user.id));
        club.accountMessage = 'Tu cuenta está conectada. Tus reservas se guardan en el club.';
      } catch (error) { club.accountMessage = error.message; }
      finally { club.authBusy = false; }
    },

    // Cierra la sesión en la interfaz y vuelve a los datos locales de invitado.
    endSession() {
      club.user = null;
      club.dashboard = null;
      club.adminMessage = '';
      club.pendingRemoval = null;
      club.adminForm = emptyMovieForm();
      if (club.page === 'admin') club.syncRoute();
      club.customerEmail = '';
      club.emailStatus = '';
      club.switchStore(localStore);
    },

    async changePassword(currentPassword, newPassword) {
      if (club.busy || club.authBusy || !club.user) return false;
      club.authBusy = true;
      try {
        await remote.request('account/password', { currentPassword, newPassword }, club.user.id);
        club.endSession();
        club.authMode = 'login';
        club.auth.password = '';
        club.accountMessage = 'Contraseña actualizada. Inicia sesión con tu nueva clave.';
        return true;
      } catch (error) {
        club.accountMessage = error.message;
        return false;
      } finally { club.authBusy = false; }
    },
    async logout() {
      if (club.busy || club.authBusy) return;
      club.authBusy = true;
      try {
        await remote.request('logout', {}, club.user.id);
        club.endSession();
        club.accountMessage = 'Sesión cerrada. Has vuelto a tus datos de invitado.';
      } catch (error) { club.accountMessage = error.message; }
      finally { club.authBusy = false; }
    },

    async loadDashboard() {
      if (!club.isAdmin || club.page !== 'admin') return;
      const version = requestVersion;
      club.adminLoading = true;
      try {
        const result = await remote.request('admin/dashboard', undefined, club.user.id);
        if (version === requestVersion && club.isAdmin) club.dashboard = result;
      } catch (error) {
        if (version === requestVersion) {
          club.dashboard = null;
          club.adminMessage = error.message;
          if ([401, 403, 409].includes(error.status)) {
            await club.restoreSession();
            club.syncRoute();
          }
        }
      } finally { if (version === requestVersion) club.adminLoading = false; }
    },

    editMovie(row) {
      const m = row.movie;
      club.pendingRemoval = null;
      club.adminMessage = '';
      club.adminForm = { id: row.id, title: m.title, year: m.year ?? '', genre: (m.genres || []).join(', '),
        poster: m.poster || '', overview: m.overview || '', copies: row.copies, version: row.version };
      club.focusSection('alta-titulo');
    },
    cancelEdit() {
      club.adminForm = emptyMovieForm();
      club.adminMessage = '';
    },
    async changeCatalog(action, movie) {
      if (club.busy || club.adminLoading || !club.isAdmin) return;
      const form = club.adminForm;
      const source = form.sourceMovie?.id === form.id ? form.sourceMovie : {};
      const saving = action === 'add' || action === 'update';
      const data = saving
        ? { ...source, id: form.id, title: form.title, year: form.year || null, poster: form.poster,
            overview: form.overview, copies: form.copies, version: form.version, genres: form.genre.split(',').map(g => g.trim()).filter(Boolean) }
        : { id: movie.id };
      club.busy = true;
      club.adminMessage = '';
      try {
        await remote.request('admin/' + action, data, club.user.id);
        club.pendingRemoval = null;
        if (saving) club.adminForm = emptyMovieForm();
        const messages = { add: 'Película agregada al catálogo.', update: 'Cambios guardados.', remove: 'Película retirada del catálogo.', restore: 'Película restaurada en el catálogo.' };
        club.adminMessage = messages[action];
        await club.loadDashboard();
        await store.refreshFromStorage();
      } catch (error) { club.adminMessage = error.message; }
      finally { club.busy = false; }
    },

    async importGuest() {
      if (!club.user) return;
      const guest = localStore.getState();
      await club.runAction(async () => {
        for (const movie of guest.favorites) if (!club.isFavorite(movie.id)) await store.toggleFavorite(movie);
        for (const item of guest.cart) if (!club.isInCart(item.movie.id) && !club.isRented(item.movie.id)) await store.addToCart(item.movie, item.days);
      }, 'Favoritos y carrito de invitado incorporados. Los alquileres de demostración permanecen separados.');
    },

    surpriseMe() {
      const choices = club.filteredMovies.filter(movie => !club.isRented(movie.id));
      if (!choices.length) { club.notice = 'No hay películas disponibles con estos filtros.'; return; }
      window.location.hash = club.movieUrl(choices[Math.floor(Math.random() * choices.length)]);
    },

    downloadHistory() {
      const lines = ['SAKILA · MI HISTORIAL', club.user ? club.user.name : 'Modo invitado', 'Importes en bolivianos. Sin cobros reales.', '', ...club.state.rentals.map(rental => `${rental.movie.title}\nDesde: ${rental.startDate} · Vence: ${rental.dueDate}\nAlquiler: ${club.money(rental.totalCents)} · Estado: ${club.rentalStatus(rental)}\nMulta: ${club.money(club.feeFor(rental))}\n`)];
      const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url; link.download = 'sakila-mi-historial.txt'; link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    },

    focusSection(id) {
      nextTick(() => {
        const target =
          document.getElementById(id) ||
          document.getElementById("contenido");

        if (!target) return;

        target.tabIndex = -1;
        target.focus({ preventScroll: true });
        target.scrollIntoView?.({ block: "start", behavior: "instant" });
      });
    },

    // Interpreta el hash de la URL, aplica permisos y carga los datos de la vista elegida.
    syncRoute(initialLoad = false) {
      const route = readRoute();
      if (route.page === 'admin' && !club.sessionLoading && !club.isAdmin) {
        route.page = club.user ? 'catalogo' : 'cuenta';
        window.history.replaceState(null, '', '#/' + route.page);
      }

      const changed =
        club.page !== route.page ||
        club.movieId !== (route.query.get("id") || "");

      if (changed || initialLoad) {
        requestVersion += 1;
        club.loading = false;
        club.error = "";
        club.apiWarning = "";
        club.notice = "";
        club.page = route.page;
        club.pendingRemoval = null;
        club.adminMessage = '';
        club.dashboard = null;
        club.movieId = route.query.get("id") || "";
        club.detailMovie = null;
        club.selectedDays = "3";

        document.body.className = `page-${club.page}`;
        document.title = `${titles[club.page]} | Sakila · Club de Videos`;
      }

      if (club.page === "catalogo") {
        if (route.query.has("genero")) {
          club.filters.genre = route.query.get("genero");
        }

        if (route.query.has("buscar")) {
          club.filters.search = route.query.get("buscar");
        }
      }

      if ((changed || initialLoad) && ["index", "catalogo", "pelicula"].includes(club.page)) club.loadMovies(false);
      if ((changed || initialLoad) && club.page === 'admin' && club.isAdmin) club.loadDashboard();
      const section = route.query.get("seccion");

      if (!initialLoad || section) {
        club.focusSection(
          ["pendientes", "historial", "multas"].includes(section)
            ? section
            : "contenido"
        );
      }
    },

    money: D.formatMoney,

    displayDate: D.formatDate,

    genreValue,

    movieUrl(movie) { return `#/pelicula?id=${encodeURIComponent(typeof movie === "string" ? movie : movie.id)}`; },

    moviePrice() { return D.POLICY.dailyRateCents; },

    availabilityLabel(movie) {
      if (club.isRented(movie.id)) return 'Tienes un alquiler activo de esta película.';
      if (club.isInCart(movie.id)) return 'Ya está en tu carrito.';
      const available = club.availability[movie.id];
      if (available !== undefined) return available ? `${available} ejemplares disponibles · Se comprueban al confirmar` : 'Sin ejemplares disponibles por ahora';
      return club.user ? 'Existencias verificadas al confirmar.' : 'Disponible en modo invitado.';
    },

    validDays(value) {
      try {
        D.normalizeDays(value);
        return true;
      } catch {
        return false;
      }
    },

    amount(value) {
      try {
        return D.rentalTotal(value);
      } catch {
        return 0;
      }
    },

    dueFor(value) {
      try {
        return D.addDays(club.today, D.normalizeDays(value));
      } catch {
        return "";
      }
    },

    isFavorite(id) {
      return club.state.favorites.some(movie => movie.id === id);
    },

    isInCart(id) {
      return club.state.cart.some(item => item.movie.id === id);
    },

    isRented(id) {
      return club.state.rentals.some(
        rental => rental.movie.id === id && !rental.returnedDate
      );
    },

    lateDays(rental) {
      return D.overdueDays(rental.dueDate, rental.returnedDate || club.today);
    },

    feeFor(rental) {
      return rental.returnedDate
        ? rental.lateFeeCents
        : D.fineTotal(rental.dueDate, club.today);
    },

    rentalStatus(rental) {
      if (rental.returnedDate) {
        return club.lateDays(rental)
          ? "Devuelta fuera de plazo"
          : "Devuelta a tiempo";
      }

      return club.lateDays(rental)
        ? "Devolución vencida"
        : "En préstamo";
    },

    onImageError(id) {
      club.imageErrors[id] = true;
    },

    acceptState(next) {
      const drafts = {};

      for (const item of next.cart) {
        const draft = club.cartDays[item.movie.id];

        drafts[item.movie.id] =
          draft !== undefined && !club.validDays(draft)
            ? draft
            : String(item.days);
      }

      club.cartDays = drafts;
      club.state = next;
      club.storageWarning = store.getWarning();
    },

    async runAction(action, message) {
      if (club.busy || club.sessionLoading || club.authBusy) return null;
      club.busy = true;
      try {
        const result = await action();
        club.notice = typeof message === "function" ? message(result) : message;
        club.storageWarning = store.getWarning();

        return result;

      } catch (error) {
        club.acceptState(store.getState());
        club.notice = error.message || "No se pudo completar la acción. Inténtalo de nuevo.";
        return null;
      } finally { club.busy = false; }
    },

    toggleFavorite(movie) {
      const existed = club.isFavorite(movie.id);

      return club.runAction(() => store.toggleFavorite(movie), existed ? `${movie.title} se quitó de favoritos.` : `${movie.title} se guardó en favoritos.`);
    },

    addToCart(movie, days = 3) {
      return club.runAction(
        () => store.addToCart(movie, days),
        `${movie.title} se añadió al carrito. Puedes revisar los días antes de reservar.`
      );
    },

    async updateCartDays(id, value) {
      if (club.sessionLoading || club.authBusy || club.busy) return;
      club.cartDays[id] = value;
      club.lastReservation = null;

      if (!club.validDays(value)) return;

      try { await store.updateDays(id, value); }
      catch (error) { club.notice = error.message; club.acceptState(store.getState()); }
    },

    removeFromCart(id) {
      club.runAction(
        () => store.removeFromCart(id),
        "Película eliminada del carrito."
      );

      club.lastReservation = null;
    },

    clearCart() {
      club.runAction(
        () => store.clearCart(),
        "El carrito está vacío."
      );

      club.lastReservation = null;
    },

    async checkout() {
      if (club.checkoutInvalid) {
        club.notice = "Revisa el carrito: cada película necesita entre 1 y 30 días de préstamo.";
        return;
      }

      const email = club.customerEmail.trim();

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        club.notice = "Escribe un correo válido para recibir el comprobante.";
        return;
      }

      const created = await club.runAction(async () => {
        if (!club.user && club.remoteCatalog) {
          const current = await remote.request('catalog');
          const ids = new Set(current.movies.map(movie => movie.id));
          const withdrawn = club.state.cart.find(item => !ids.has(item.movie.id));
          if (withdrawn) throw new Error(withdrawn.movie.title + ' ya no está disponible. Retírala del carrito para continuar.');
        }
        return store.checkout();
      }, "Reserva registrada. Consulta tus fechas de devolución en Mi club.");
      if (!created) return;

      club.lastReservation = {
        ids: created.map(rental => rental.id),
        count: created.length,
        totalCents: created.reduce(
          (sum, rental) => sum + rental.totalCents,
          0
        )
      };

      club.emailStatus = "La reserva se registró. Estamos preparando el correo.";
      club.sendReservationEmail(created, email);

      nextTick(() => {
        document.getElementById("confirmacion-titulo")?.focus();
      });
    },

    downloadReceipt(rentals) {
      try {
        receipt.download(rentals);
        club.notice = "El comprobante PDF se descargó correctamente.";

      } catch (error) {
        club.notice = error.message || "No se pudo generar el comprobante.";
      }
    },

    downloadLastReservation() {
      if (!club.lastReservation) return;

      const rentals = club.state.rentals.filter(
        rental => club.lastReservation.ids.includes(rental.id)
      );

      club.downloadReceipt(rentals);
    },

    downloadRentalPDF(rental) {
      club.downloadReceipt([rental]);
    },

    async sendReservationEmail(rentals, email) {
      if (club.demo) {
        club.emailStatus = 'Reserva de prueba registrada. Puedes descargar el comprobante.';
        return;
      }
      const appElement = document.getElementById("app");
      const config = appElement ? appElement.dataset : {};

      const publicKey = config.emailjsPublicKey || "";
      const serviceId = config.emailjsServiceId || "";
      const templateId = config.emailjsTemplateId || "";

      if (
        !window.emailjs ||
        !publicKey ||
        !serviceId ||
        !templateId ||
        [publicKey, serviceId, templateId].some(value => value.startsWith("TU_"))
      ) {
        club.emailStatus = "La reserva quedó registrada, pero falta configurar el correo. Puedes descargar el PDF.";
        return;
      }

      try {
        const totalCents = rentals.reduce(
          (sum, rental) => sum + rental.totalCents,
          0
        );

        const movies = rentals.map(rental =>
          `${rental.movie.title} - ${rental.days} días - ${D.formatMoney(rental.totalCents)}`
        ).join("\n");

        await window.emailjs.send(
          serviceId,
          templateId,
          {
            to_email: email,
            to_name: club.user?.name || 'Socio Sakila',
            correo_cliente: email,
            referencia: rentals[0].id,
            fecha: D.formatDate(rentals[0].startDate),
            peliculas: movies,
            total: D.formatMoney(totalCents)
          },
          { publicKey }
        );

        club.emailStatus = `Enviamos el resumen de tu reserva a ${email}.`;

      } catch (error) {
        console.error("No se pudo enviar el correo:", error);

        club.emailStatus = "La reserva quedó registrada, pero no pudimos enviar el correo. Puedes descargar el PDF.";
      }
    },

    returnRental(id) {
      return club.runAction(() => store.returnRental(id), rental => `${rental.movie.title}: devolución registrada${rental.lateFeeCents ? `. Multa simulada: ${club.money(rental.lateFeeCents)}` : " sin recargo"}.`);
    },

    resetFilters() {
      club.filters = {
        search: "",
        genre: "",
        certification: "",
        sort: "titulo-asc"
      };

      club.pageNumber = 1;
    },

    changePage(delta) {
      club.pageNumber = Math.min(
        club.totalPages,
        Math.max(1, club.pageNumber + delta)
      );

      nextTick(() => {
        const heading = document.getElementById("resultados-titulo");

        if (heading) {
          heading.tabIndex = -1;
          heading.focus({ preventScroll: true });
        }
      });
    },

    // Carga catálogo o ficha desde el backend o Cinemeta; descarta respuestas obsoletas.
    async loadMovies(force = true) {
      const version = ++requestVersion;

      club.loading = true;
      club.error = "";
      club.apiWarning = "";

      try {
        const detail = club.page === 'pelicula';
        const id = club.movieId;
        if (detail && !id) return;
        if (detail && !/^tt\d{7,10}$/.test(id)) throw new Error('El enlace de la película no es válido. Elige un título desde el catálogo.');
        if (club.remoteCatalog) {
          const catalog = await remote.request('catalog');
          if (version !== requestVersion) return;
          club.movies = catalog.movies.map(D.validateMovie);
          club.availability = catalog.availability;
          club.detailMovie = detail ? club.movies.find(movie => movie.id === id) || null : null;
        } else if (detail) {
          const cached = [...club.movies, ...club.state.favorites, ...club.state.cart.map(item => item.movie), ...club.state.rentals.map(rental => rental.movie)].find(movie => movie.id === id);
          try {
            const movie = await API.getMovie(id, { force });
            if (version !== requestVersion) return;
            club.detailMovie = D.validateMovie(movie);
          } catch (error) {
            if (version !== requestVersion) return;
            if (!cached) throw error;
            club.detailMovie = cached;
            club.apiWarning = 'La ficha guardada está disponible sin conexión.';
          }
        } else {
          const movies = await API.loadCatalog({ force });
          if (version !== requestVersion) return;
          club.movies = movies.map(D.validateMovie);
        }
        if (detail && club.detailMovie) document.title = club.detailMovie.title + ' | Sakila';
        if (!detail && club.filters.genre && !club.availableGenres.some(g => genreValue(g) === club.filters.genre)) club.filters.genre = '';
        if (!club.remoteCatalog && !club.apiWarning) club.apiWarning = API.getStatus?.().warning || '';
      } catch (error) {
        if (version === requestVersion) {
          club.error = error.message || "No pudimos cargar las películas. Comprueba tu conexión y vuelve a intentarlo.";
        }

      } finally {
        if (version === requestVersion) {
          club.loading = false;
        }
      }
    }
  });

  watch(() => club.filters, () => { club.pageNumber = 1; }, { deep: true });
  watch(() => club.totalPages, pages => { club.pageNumber = Math.min(club.pageNumber, pages); });

  // Sincroniza rutas, sesión y almacenamiento al montar; registra listeners y los limpia al salir.
  onMounted(() => {
    unsubscribe = store.subscribe(next => club.acceptState(next));

    storageListener = event => {
      if (
        event.key === guestStore.STORAGE_KEY ||
        event.key === null
      ) {
        store.refreshFromStorage();
      }
    };

    visibilityListener = async () => {
      if (document.visibilityState === "hidden" || club.authBusy || club.busy || club.sessionLoading) return;
      club.today = D.dateKey();
      if (club.accountReady) {
        club.sessionLoading = true;
        await club.restoreSession();
        club.syncRoute();
        if (club.isAdmin && club.page === 'admin') await club.loadDashboard();
      }
      store.refreshFromStorage();
    };

    window.addEventListener("storage", storageListener);
    document.addEventListener("visibilitychange", visibilityListener);

    clock = window.setInterval(() => {
      club.today = D.dateKey();
    }, 60000);

    routeListener = () => club.syncRoute();

    window.addEventListener("hashchange", routeListener);

    club.restoreSession().then(() => club.syncRoute(true));
    if (startup) startup.hidden = true;
  });
  onBeforeUnmount(() => {
    unsubscribe?.();

    window.removeEventListener("hashchange", routeListener);
    window.clearInterval(clock);
    window.removeEventListener("storage", storageListener);
    document.removeEventListener("visibilitychange", visibilityListener);

    requestVersion += 1;
  });
  return club;
}
