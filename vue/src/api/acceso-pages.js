// Vacío en la compilación local. Pages recibe únicamente la dirección pública de la API.
export const apiOrigin = import.meta.env.VITE_API_ORIGIN || '';
const prefix = 'sakila.' + apiOrigin + '.';
const key = name => prefix + name;

function randomValue() {
  return base64url(crypto.getRandomValues(new Uint8Array(32)));
}
function base64url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
export function sessionToken() {
  return apiOrigin ? sessionStorage.getItem(key('session')) : null;
}
export function clearSession() {
  if (apiOrigin) sessionStorage.removeItem(key('session'));
}

export async function beginAccess(mode) {
  const verifier = randomValue();
  const state = randomValue();
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const challenge = base64url(new Uint8Array(bytes));
  sessionStorage.setItem(key('pending'), JSON.stringify({ verifier, state }));
  const url = new URL('/acceso',apiOrigin);
  url.hash = new URLSearchParams({ mode, challenge, state }).toString();
  location.assign(url);
}

export async function finishAccess() {
  if (!apiOrigin || !location.hash.startsWith('#/acceso?')) return '';
  const params = new URLSearchParams(location.hash.split('?')[1]);
  history.replaceState(null, '', location.pathname + location.search + '#/cuenta');
  const pending = JSON.parse(sessionStorage.getItem(key('pending')) || 'null');
  if (!pending || pending.state !== params.get('state')) throw new Error('El acceso no corresponde a esta pestaña.');
  sessionStorage.removeItem(key('pending'));
  if (params.get('changed') === '1') {
    clearSession();
    return 'Contraseña actualizada. Inicia sesión con tu nueva clave.';
  }
  const response = await fetch(apiOrigin + '/api/pages/exchange', {
    method:'POST', credentials:'omit', headers:{ 'Content-Type':'application/json' },
    body: JSON.stringify({ code:params.get('code'), verifier:pending.verifier }),
    signal:AbortSignal.timeout(30000)
  });
  if (!response.ok) throw new Error('El acceso caducó. Pulsa Iniciar sesión para volver a entrar.');
  const { token } = await response.json();
  if (!/^[a-f0-9]{64}$/.test(token)) throw new Error('La respuesta de acceso no es válida.');
  sessionStorage.setItem(key('session'),token);
  return 'Tu cuenta está conectada.';
}
