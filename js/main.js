(function () {
  "use strict";

  const startup = document.getElementById("app-loading");

  if (!window.Vue || !window.SakilaDomain || !window.SakilaStore || !window.SakilaAPI) {
    if (startup) startup.textContent = "No se pudo iniciar Sakila. Recarga la página para volver a intentarlo.";
    return;
  }

  const D = window.SakilaDomain;
  const API = window.SakilaAPI;

  const titles = {
    index: "Inicio",
    catalogo: "Catálogo",
    pelicula: "Película",
    carrito: "Mi carrito",
    "mi-club": "Mi club",
    favoritos: "Favoritos",
    ayuda: "Ayuda",
    admin: "Administración"
  };

  const titles = { index: "Inicio", catalogo: "Catálogo", pelicula: "Película", carrito: "Mi carrito", "mi-club": "Mi club", favoritos: "Favoritos", ayuda: "Ayuda", cuenta: "Mi cuenta" };
  function readRoute() {
    const [path, search = ""] = window.location.hash.replace(/^#\/?/, "").split("?");
    const page = path === "inicio" || !Object.hasOwn(titles, path) ? "index" : path;

    return {
      page,
      query: new URLSearchParams(search)
    };
  }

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

  try {
    storage = window.localStorage;
  } catch {
    storage = null;
  }

  const store = window.SakilaStore.createStore(storage);

  try { storage = window.localStorage; } catch { storage = null; }
  const localStore = window.SakilaStore.createStore(storage);
  let store = localStore;
  let unsubscribe;
  let clock;
  let requestVersion = 0;
  let storageListener;
  let visibilityListener;
  let routeListener;

  const app = Vue.createApp({
    data() {
      return {
        funciones: [], funcionId: "", asientos: [], entradasMensaje: "", enviarCorreo: false,
        page,
        user: null,
        accountReady: false,
        sessionLoading: Boolean(window.SakilaRemote),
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

        adminSearch: "",
        adminStatus: "todas"
      };
    },

    computed: {
      featuredMovies() { return this.movies.slice(0, 6); },
      recommendations() {
        const genres = new Set(this.state.favorites.flatMap(movie => movie.genres));
        return this.movies.filter(movie => !this.isRented(movie.id)).slice().sort((a, b) => {
          const score = movie => movie.genres.filter(genre => genres.has(genre)).length;
          return score(b) - score(a) || (b.year || 0) - (a.year || 0);
        }).slice(0, 4);
      },
      guestItems() { const state = localStore.getState(); return state.cart.length + state.favorites.length; },
      availableGenres() {
        return [...new Set(this.movies.flatMap(movie => movie.genres))]
          .sort((a, b) => a.localeCompare(b, "es"));
      },

      filteredMovies() {
        const search = normalize(this.filters.search);

        const filtered = this.movies.filter(movie => {
          const matchesSearch =
            !search ||
            normalize([movie.title, movie.originalTitle, ...movie.cast].join(" "))
              .includes(search);

          const matchesGenre =
            !this.filters.genre ||
            movie.genres.some(genre => genreValue(genre) === this.filters.genre);

          const classification = this.filters.certification;
          const known = ["G", "PG", "PG-13", "R", "NC-17"].includes(movie.certification);

          const matchesClassification =
            !classification ||
            (classification === "sin-clasificar" ? !known : movie.certification === classification);

          return matchesSearch && matchesGenre && matchesClassification;
        });

        return filtered.sort((a, b) => {
          if (this.filters.sort === "estreno-desc") {
            return (b.year || 0) - (a.year || 0) || a.title.localeCompare(b.title, "es");
          }

          if (this.filters.sort === "duracion-asc") {
            return (a.runtime || Infinity) - (b.runtime || Infinity) || a.title.localeCompare(b.title, "es");
          }

          return a.title.localeCompare(b.title, "es");
        });
      },

      pagedMovies() {
        return this.filteredMovies.slice(
          (this.pageNumber - 1) * this.pageSize,
          this.pageNumber * this.pageSize
        );
      },

      totalPages() {
        return Math.max(1, Math.ceil(this.filteredMovies.length / this.pageSize));
      },

      currentMovie() {
        return this.detailMovie;
      },

      trailerEmbed() {
        const trailer = this.currentMovie?.trailer;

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
      },

      cartCount() {
        return this.state.cart.length;
      },

      cartTotal() {
        return this.state.cart.reduce(
          (total, item) => total + this.amount(this.cartDays[item.movie.id] ?? item.days),
          0
        );
      },

      checkoutInvalid() {
        return !this.cartCount ||
          this.state.cart.some(item =>
            !this.validDays(this.cartDays[item.movie.id] ?? item.days) ||
            this.isRented(item.movie.id)
          );
        return this.busy || this.sessionLoading || !this.cartCount || this.state.cart.some(item => !this.validDays(this.cartDays[item.movie.id] ?? item.days) || this.isRented(item.movie.id));
      },

      activeRentals() {
        return this.state.rentals
          .filter(rental => !rental.returnedDate)
          .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
      },

      completedRentals() {
        return this.state.rentals
          .filter(rental => rental.returnedDate)
          .sort((a, b) => b.returnedDate.localeCompare(a.returnedDate));
      },

      lateCount() {
        return this.activeRentals.filter(rental => this.lateDays(rental) > 0).length;
      },

      fines() {
        return this.state.rentals.filter(rental => this.feeFor(rental) > 0);
      },

      finesTotal() {
        return this.fines.reduce((sum, rental) => sum + this.feeFor(rental), 0);
      },

      adminRentalCount() {
        return this.state.rentals.length;
      },

      adminActiveCount() {
        return this.state.rentals.filter(rental => !rental.returnedDate).length;
      },

      adminReturnedCount() {
        return this.state.rentals.filter(rental => Boolean(rental.returnedDate)).length;
      },

      adminFinesTotal() {
        return this.state.rentals.reduce(
          (sum, rental) => sum + this.feeFor(rental),
          0
        );
      },

      adminRentals() {
        const search = normalize(this.adminSearch);

        return [...this.state.rentals]
          .filter(rental => {
            const matchesSearch =
              !search ||
              normalize(`${rental.id} ${rental.movie.title}`).includes(search);

            const matchesStatus =
              this.adminStatus === "pendientes"
                ? !rental.returnedDate
                : this.adminStatus === "devueltas"
                  ? Boolean(rental.returnedDate)
                  : this.adminStatus === "vencidas"
                    ? !rental.returnedDate && this.lateDays(rental) > 0
                    : true;

            return matchesSearch && matchesStatus;
          })
          .sort((a, b) => b.startDate.localeCompare(a.startDate));
      }
    },

    watch: {
      filters: {
        deep: true,
        handler() {
          this.pageNumber = 1;
        }
      },

      totalPages(value) {
        this.pageNumber = Math.min(this.pageNumber, value);
      }
    },

    methods: {
      async cargarFunciones() {
        if (!window.SakilaRemote) return;
        try { this.funciones=(await window.SakilaRemote.request('funciones')).funciones; this.asientos=[]; this.entradasMensaje=this.funciones.length ? '' : 'No hay funciones programadas por el momento.'; }
        catch { this.entradasMensaje='No se pudieron cargar las funciones. Comprueba el servidor y PostgreSQL.'; }
      },
      elegirAsiento(asiento) {
        if(this.asientos.includes(asiento)) this.asientos=this.asientos.filter(s=>s!==asiento);
        else if(this.asientos.length<6) this.asientos.push(asiento);
      },
      async reservarAsientos() {
        if(this.busy || !this.user || !this.asientos.length) return;
        this.busy=true;
        try {
          const result=await window.SakilaRemote.request('entradas',{funcion:this.funcionId,asientos:this.asientos,correo:this.enviarCorreo},this.user.id);
          await this.cargarFunciones();
          this.entradasMensaje='Reserva confirmada. Referencias: '+result.tickets.join(', ')+' · Correo: '+result.correo;
        } catch(error) { this.entradasMensaje=error.message; }
        finally { this.busy=false; }
      },
      switchStore(next) {
        unsubscribe?.();
        store = next;
        this.cartDays = {};
        this.lastReservation = null;
        this.acceptState(store.getState());
        unsubscribe = store.subscribe(state => this.acceptState(state));
      },
      async restoreSession() {
        if (!window.SakilaRemote) { this.sessionLoading = false; return; }
        try {
          const result = await window.SakilaRemote.request('session');
          this.accountReady = result.configured;
          this.user = result.user;
          if (result.user) this.switchStore(window.SakilaRemote.createStore(result.state, result.user.id));
          else if (!result.configured) this.accountMessage = 'Las cuentas estarán disponibles cuando conectes PostgreSQL. Puedes usar el modo invitado.';
        } catch { this.accountMessage = 'No se pudo conectar con el servidor de cuentas. El modo invitado sigue disponible.'; }
        finally { this.sessionLoading = false; }
      },
      async authenticate() {
        if (this.authBusy || this.busy || !this.accountReady) return;
        this.authBusy = true;
        this.accountMessage = '';
        try {
          const result = await window.SakilaRemote.request(this.authMode, this.auth);
          this.user = result.user;
          this.auth.password = '';
          this.switchStore(window.SakilaRemote.createStore(result.state, result.user.id));
          this.accountMessage = 'Tu cuenta está conectada. Tus reservas se guardan en el club.';
        } catch (error) { this.accountMessage = error.message; }
        finally { this.authBusy = false; }
      },
      async logout() {
        if (this.busy || this.authBusy) return;
        this.authBusy = true;
        try {
          await window.SakilaRemote.request('logout', {}, this.user.id);
          this.user = null;
          this.switchStore(localStore);
          this.accountMessage = 'Sesión cerrada. Has vuelto a tus datos de invitado.';
        } catch (error) { this.accountMessage = error.message; }
        finally { this.authBusy = false; }
      },
      async importGuest() {
        if (!this.user) return;
        const guest = localStore.getState();
        await this.runAction(async () => {
          for (const movie of guest.favorites) if (!this.isFavorite(movie.id)) await store.toggleFavorite(movie);
          for (const item of guest.cart) if (!this.isInCart(item.movie.id) && !this.isRented(item.movie.id)) await store.addToCart(item.movie, item.days);
        }, 'Favoritos y carrito de invitado incorporados. Los alquileres de demostración permanecen separados.');
      },
      surpriseMe() {
        const choices = this.filteredMovies.filter(movie => !this.isRented(movie.id));
        if (!choices.length) { this.notice = 'No hay películas disponibles con estos filtros.'; return; }
        window.location.hash = this.movieUrl(choices[Math.floor(Math.random() * choices.length)]);
      },
      downloadHistory() {
        const lines = ['SAKILA · MI HISTORIAL', this.user ? this.user.name : 'Modo invitado', 'Importes en bolivianos. Sin cobros reales.', '', ...this.state.rentals.map(rental => `${rental.movie.title}\nDesde: ${rental.startDate} · Vence: ${rental.dueDate}\nAlquiler: ${this.money(rental.totalCents)} · Estado: ${this.rentalStatus(rental)}\nMulta: ${this.money(this.feeFor(rental))}\n`)];
        const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' }));
        const link = document.createElement('a');
        link.href = url; link.download = 'sakila-mi-historial.txt'; link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      focusSection(id) {
        this.$nextTick(() => {
          const target =
            document.getElementById(id) ||
            document.getElementById("contenido");

          if (!target) return;

          target.tabIndex = -1;
          target.focus({ preventScroll: true });
          target.scrollIntoView?.({ block: "start", behavior: "instant" });
        });
      },

      syncRoute(initialLoad = false) {
        if (readRoute().page === 'mi-club') this.cargarFunciones();
        const route = readRoute();

        const changed =
          this.page !== route.page ||
          this.movieId !== (route.query.get("id") || "");

        if (changed || initialLoad) {
          requestVersion += 1;
          this.loading = false;
          this.error = "";
          this.apiWarning = "";
          this.notice = "";
          this.page = route.page;
          this.movieId = route.query.get("id") || "";
          this.detailMovie = null;
          this.selectedDays = "3";

          document.body.className = `page-${this.page}`;
          document.title = `${titles[this.page]} | Sakila · Club de Videos`;
        }

        if (this.page === "catalogo") {
          if (route.query.has("genero")) {
            this.filters.genre = route.query.get("genero");
          }

          if (route.query.has("buscar")) {
            this.filters.search = route.query.get("buscar");
          }
        }

        if ((changed || initialLoad) && ["catalogo", "pelicula"].includes(this.page)) {
          this.loadMovies(false);
        }

        if ((changed || initialLoad) && ["index", "catalogo", "pelicula"].includes(this.page)) this.loadMovies(false);
        const section = route.query.get("seccion");

        if (!initialLoad || section) {
          this.focusSection(
            ["pendientes", "historial", "multas"].includes(section)
              ? section
              : "contenido"
          );
        }
      },

      money: D.formatMoney,
      displayDate: D.formatDate,
      genreValue,

      movieUrl(movie) {
        return `#/pelicula?id=${encodeURIComponent(typeof movie === "string" ? movie : movie.id)}`;
      },

      moviePrice() {
        return D.POLICY.dailyRateCents;
      },

      movieUrl(movie) { return `#/pelicula?id=${encodeURIComponent(typeof movie === "string" ? movie : movie.id)}`; },
      moviePrice() { return D.POLICY.dailyRateCents; },
      availabilityLabel(movie) {
        if (this.isRented(movie.id)) return 'Tienes un alquiler activo de esta película.';
        if (this.isInCart(movie.id)) return 'Ya está en tu carrito.';
        const available = this.availability[movie.id];
        if (available !== undefined) return available ? `${available} ejemplares disponibles · Se comprueban al confirmar` : 'Sin ejemplares disponibles por ahora';
        return this.user ? 'Existencias verificadas al confirmar.' : 'Disponible en modo invitado.';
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
          return D.addDays(this.today, D.normalizeDays(value));
        } catch {
          return "";
        }
      },

      isFavorite(id) {
        return this.state.favorites.some(movie => movie.id === id);
      },

      isInCart(id) {
        return this.state.cart.some(item => item.movie.id === id);
      },

      isRented(id) {
        return this.state.rentals.some(
          rental => rental.movie.id === id && !rental.returnedDate
        );
      },

      lateDays(rental) {
        return D.overdueDays(rental.dueDate, rental.returnedDate || this.today);
      },

      feeFor(rental) {
        return rental.returnedDate
          ? rental.lateFeeCents
          : D.fineTotal(rental.dueDate, this.today);
      },

      rentalStatus(rental) {
        if (rental.returnedDate) {
          return this.lateDays(rental)
            ? "Devuelta fuera de plazo"
            : "Devuelta a tiempo";
        }

        return this.lateDays(rental)
          ? "Devolución vencida"
          : "En préstamo";
      },

      onImageError(id) {
        this.imageErrors[id] = true;
      },

      acceptState(next) {
        const drafts = {};

        for (const item of next.cart) {
          const draft = this.cartDays[item.movie.id];

          drafts[item.movie.id] =
            draft !== undefined && !this.validDays(draft)
              ? draft
              : String(item.days);
        }

        this.cartDays = drafts;
        this.state = next;
        this.storageWarning = store.getWarning();
      },

      runAction(action, message) {
        try {
          const result = action();

          this.notice =
            typeof message === "function"
              ? message(result)
              : message;

      async runAction(action, message) {
        if (this.busy || this.sessionLoading || this.authBusy) return null;
        this.busy = true;
        try {
          const result = await action();
          this.notice = typeof message === "function" ? message(result) : message;
          this.storageWarning = store.getWarning();

          return result;

        } catch (error) {
          this.acceptState(store.getState());
          this.notice = error.message || "No se pudo completar la acción. Inténtalo de nuevo.";
          return null;
        } finally { this.busy = false; }
      },

      toggleFavorite(movie) {
        const existed = this.isFavorite(movie.id);

        this.runAction(
          () => store.toggleFavorite(movie),
          existed
            ? `${movie.title} se quitó de favoritos.`
            : `${movie.title} se guardó en favoritos.`
        );
        return this.runAction(() => store.toggleFavorite(movie), existed ? `${movie.title} se quitó de favoritos.` : `${movie.title} se guardó en favoritos.`);
      },

      addToCart(movie, days = 3) {
        this.runAction(
          () => store.addToCart(movie, days),
          `${movie.title} se añadió al carrito. Puedes revisar los días antes de reservar.`
        );
      },

      updateCartDays(id, value) {
        return this.runAction(() => store.addToCart(movie, days), `${movie.title} se añadió al carrito. Puedes revisar los días antes de reservar.`);
      },
      async updateCartDays(id, value) {
        if (this.sessionLoading || this.authBusy || this.busy) return;
        this.cartDays[id] = value;
        this.lastReservation = null;

        if (!this.validDays(value)) return;

        try {
          store.updateDays(id, value);
        } catch (error) {
          this.notice = error.message;
          this.acceptState(store.getState());
        }
        try { await store.updateDays(id, value); }
        catch (error) { this.notice = error.message; this.acceptState(store.getState()); }
      },

      removeFromCart(id) {
        this.runAction(
          () => store.removeFromCart(id),
          "Película eliminada del carrito."
        );

        this.lastReservation = null;
      },

      clearCart() {
        this.runAction(
          () => store.clearCart(),
          "El carrito está vacío."
        );

        this.lastReservation = null;
      },

      checkout() {
      async checkout() {
        if (this.checkoutInvalid) {
          this.notice = "Revisa el carrito: cada película necesita entre 1 y 30 días de préstamo.";
          return;
        }

        const email = this.customerEmail.trim();

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          this.notice = "Escribe un correo válido para recibir el comprobante.";
          return;
        }

        const created = this.runAction(
          () => store.checkout(),
          "Reserva registrada. Consulta tus fechas de devolución en Mi club."
        );

        const created = await this.runAction(() => store.checkout(), "Reserva registrada. Consulta tus fechas de devolución en Mi club.");
        if (!created) return;

        this.lastReservation = {
          ids: created.map(rental => rental.id),
          count: created.length,
          totalCents: created.reduce(
            (sum, rental) => sum + rental.totalCents,
            0
          )
        };

        this.emailStatus = "La reserva se registró. Estamos preparando el correo.";
        this.sendReservationEmail(created, email);

        this.$nextTick(() => {
          document.getElementById("confirmacion-titulo")?.focus();
        });
      },

      downloadReceipt(rentals) {
        try {
          if (!window.SakilaReceipt) {
            throw new Error("No se pudo cargar el generador del comprobante.");
          }

          window.SakilaReceipt.download(rentals);
          this.notice = "El comprobante PDF se descargó correctamente.";

        } catch (error) {
          this.notice = error.message || "No se pudo generar el comprobante.";
        }
      },

      downloadLastReservation() {
        if (!this.lastReservation) return;

        const rentals = this.state.rentals.filter(
          rental => this.lastReservation.ids.includes(rental.id)
        );

        this.downloadReceipt(rentals);
      },

      downloadRentalPDF(rental) {
        this.downloadReceipt([rental]);
      },

      async sendReservationEmail(rentals, email) {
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
          this.emailStatus = "La reserva quedó registrada, pero falta configurar el correo. Puedes descargar el PDF.";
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
              correo_cliente: email,
              referencia: rentals[0].id,
              fecha: D.formatDate(rentals[0].startDate),
              peliculas: movies,
              total: D.formatMoney(totalCents)
            },
            { publicKey }
          );

          this.emailStatus = `Enviamos el resumen de tu reserva a ${email}.`;

        } catch (error) {
          console.error("No se pudo enviar el correo:", error);

          this.emailStatus = "La reserva quedó registrada, pero no pudimos enviar el correo. Puedes descargar el PDF.";
        }
      },

      returnRental(id) {
        this.runAction(
          () => store.returnRental(id),
          rental =>
            `${rental.movie.title}: devolución registrada${
              rental.lateFeeCents
                ? `. Multa simulada: ${this.money(rental.lateFeeCents)}`
                : " sin recargo"
            }.`
        );
        return this.runAction(() => store.returnRental(id), rental => `${rental.movie.title}: devolución registrada${rental.lateFeeCents ? `. Multa simulada: ${this.money(rental.lateFeeCents)}` : " sin recargo"}.`);
      },

      resetFilters() {
        this.filters = {
          search: "",
          genre: "",
          certification: "",
          sort: "titulo-asc"
        };

        this.pageNumber = 1;
      },

      changePage(delta) {
        this.pageNumber = Math.min(
          this.totalPages,
          Math.max(1, this.pageNumber + delta)
        );

        this.$nextTick(() => {
          const heading = document.getElementById("resultados-titulo");

          if (heading) {
            heading.tabIndex = -1;
            heading.focus({ preventScroll: true });
          }
        });
      },

      async loadMovies(force = true) {
        const version = ++requestVersion;

        this.loading = true;
        this.error = "";
        this.apiWarning = "";

        try {
          if (this.page === "pelicula") {
            const id = this.movieId;

            if (!id) {
              this.detailMovie = null;
              return;
            }

            if (!/^tt\d{7,10}$/.test(id)) {
              throw new Error("El enlace de la película no es válido. Elige un título desde el catálogo.");
            }

            const cached = [
              ...this.state.favorites,
              ...this.state.cart.map(item => item.movie),
              ...this.state.rentals.map(rental => rental.movie)
            ].find(movie => movie.id === id);

            if (!id) { this.detailMovie = null; return; }
            if (!/^tt\d{7,10}$/.test(id)) throw new Error("El enlace de la película no es válido. Elige un título desde el catálogo.");
            const cached = [...this.movies, ...this.state.favorites, ...this.state.cart.map(item => item.movie), ...this.state.rentals.map(rental => rental.movie)].find(movie => movie.id === id);
            try {
              const movie = await API.getMovie(id, { force });

              if (version === requestVersion) {
                this.detailMovie = D.validateMovie(movie);
              }

            } catch (error) {
              if (!cached) throw error;

              if (version === requestVersion) {
                this.detailMovie = cached;
                this.apiWarning = "Mostramos la ficha que ya guardaste; no se pudo actualizar su información.";
              }
            }

            if (this.detailMovie && version === requestVersion) {
              document.title = `${this.detailMovie.title} | Sakila`;
            }

          } else {
            const movies = await API.loadCatalog({ force });

            let movies;
            try { movies = await API.loadCatalog({ force }); }
            catch (error) {
              if (!this.accountReady) throw error;
              const saved = await window.SakilaRemote.request('catalog');
              if (!saved.movies.length) throw error;
              movies = saved.movies;
              if (version === requestVersion) this.apiWarning = 'La API no responde. Mostramos las fichas guardadas en el club.';
            }
            if (version === requestVersion) {
              this.movies = movies.map(movie => D.validateMovie(movie));

              if (
                this.filters.genre &&
                !this.availableGenres.some(
                  genre => genreValue(genre) === this.filters.genre
                )
              ) {
                this.filters.genre = "";
              }
            }
          }

          if (version === requestVersion && !this.apiWarning) {
            this.apiWarning = API.getStatus?.().warning || "";
          }

          if (this.accountReady) {
            try {
              const saved = await window.SakilaRemote.request('catalog');
              if (version === requestVersion) this.availability = saved.availability;
            } catch { }
          }
          if (version === requestVersion && !this.apiWarning) this.apiWarning = API.getStatus?.().warning || "";
        } catch (error) {
          if (version === requestVersion) {
            this.error = error.message || "No pudimos cargar las películas. Comprueba tu conexión y vuelve a intentarlo.";
          }

        } finally {
          if (version === requestVersion) {
            this.loading = false;
          }
        }
      }
    },

    mounted() {
      unsubscribe = store.subscribe(next => this.acceptState(next));

      storageListener = event => {
        if (
          event.key === window.SakilaStore.STORAGE_KEY ||
          event.key === null
        ) {
          store.refreshFromStorage();
        }
      };

      visibilityListener = () => {
        if (document.visibilityState !== "hidden") {
          this.today = D.dateKey();
          store.refreshFromStorage();
        }
      };

      window.addEventListener("storage", storageListener);
      document.addEventListener("visibilitychange", visibilityListener);

      clock = window.setInterval(() => {
        this.today = D.dateKey();
      }, 60000);

      routeListener = () => this.syncRoute();

      window.addEventListener("hashchange", routeListener);

      this.syncRoute(true);

      this.restoreSession();
      if (startup) startup.hidden = true;
    },

    beforeUnmount() {
      unsubscribe?.();

      window.removeEventListener("hashchange", routeListener);
      window.clearInterval(clock);
      window.removeEventListener("storage", storageListener);
      document.removeEventListener("visibilitychange", visibilityListener);

      requestVersion += 1;
    }
  });

  app.config.errorHandler = error => {
    console.error("Sakila:", error);

    if (startup) {
      startup.hidden = false;
      startup.textContent = "Ocurrió un problema al mostrar la página. Recarga para volver a intentarlo.";
    }
  };

  try {
    window.SakilaApp = app.mount("#app");
  } catch (error) {
    app.config.errorHandler(error);
  }
})();