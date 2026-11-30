import { apiOrigin, sessionToken, clearSession } from './acceso-pages.js';

// Centraliza las peticiones REST: credenciales, timeout y errores HTTP con su estado.
async function request(path, data, userId) {
  const token = sessionToken();
  const response = await fetch(apiOrigin + '/api/' + path, {
    method: data === undefined ? 'GET' : 'POST',
    credentials: apiOrigin ? 'omit' : 'same-origin',
    headers: { ...(token ? { Authorization:'Bearer ' + token } : {}), ...(data === undefined ? {} : { 'Content-Type': 'application/json' }), ...(userId ? { 'X-Sakila-User': userId } : {}) },
    body: data === undefined ? undefined : JSON.stringify(data),
    signal: AbortSignal.timeout(20000)
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw Object.assign(new Error(body.error || 'No se pudo conectar con el club.'), { status: response.status });
  }
  const result = await response.json();
  if (path === 'logout' || (path === 'session' && !result.user && token === sessionToken())) clearSession();
  return result;
}
// Mantiene el estado de la cuenta y serializa sus acciones para evitar peticiones simultáneas.
function createStore(initial, userId) {
  let state = initial;
  let warning = '';
  let queue = Promise.resolve();
  const listeners = new Set();
  function emit(next) {
    state = next;
    warning = '';
    for (const listener of listeners) listener(structuredClone(state));
  }
  function action(name, data = {}) {
    const job = queue.then(async () => {
      const response = await request('actions/' + name, data, userId);
      emit(response.state);
      return response.result;
    });
    queue = job.catch(() => {});
    return job;
  }
  return {
    getState: () => structuredClone(state),
    getWarning: () => warning,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    addToCart: (movie, days) => action('addToCart', { id: movie.id, days }),
    updateDays: (id, days) => action('updateDays', { id, days }),
    removeFromCart: id => action('removeFromCart', { id }),
    clearCart: () => action('clearCart'),
    toggleFavorite: movie => action('toggleFavorite', { id: movie.id }),
    checkout: () => action('checkout'),
    returnRental: id => action('returnRental', { id }),
    // Vuelve a pedir al servidor el estado más reciente y comunica fallos a los suscriptores.
    refreshFromStorage() {
      const job = queue.then(async () => {
        try { emit((await request('state', undefined, userId)).state); }
        catch (error) { warning = error.message; for (const listener of listeners) listener(structuredClone(state)); }
      });
      queue = job.catch(() => {});
      return job;
    }
  };
}

export { request, createStore };
