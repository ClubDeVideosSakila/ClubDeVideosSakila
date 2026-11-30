'use strict';
const get = id => document.getElementById(id);
const params = new URLSearchParams(location.hash.slice(1));
const mode = params.get('mode');
const challenge = params.get('challenge');
const state = params.get('state');
let destination;
async function api(path, data) {
  const response = await fetch('/api/' + path, data === undefined ? {} : {
    method: 'POST', headers: { 'Content-Type':'application/json' }, body:JSON.stringify(data)
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'No se pudo completar la operación.');
  return result;
}
async function start() {
  destination = (await api('pages/destino')).url;
  get('volver').href = destination + '#/cuenta';
  get('volver').hidden = false;
  const titles = { register:'Crear cuenta', login:'Iniciar sesión', password:'Cambiar contraseña' };
  if (!Object.hasOwn(titles,mode) || !/^[\w-]{43}$/.test(challenge || '') || !/^[\w-]{43}$/.test(state || '')) {
    throw new Error('Abre Mi cuenta en el club para iniciar el acceso.');
  }
  get('titulo').textContent = get('enviar').textContent = titles[mode];
  get('nombre-label').hidden = !(get('nombre').required = mode === 'register');
  get('nueva-label').hidden = !(get('nueva').required = mode === 'password');
  get('repite-label').hidden = !(get('repite').required = mode === 'password');
  if (mode === 'register') get('clave').autocomplete = 'new-password';
  get('formulario').hidden = false;
}
get('formulario').addEventListener('submit', async event => {
  event.preventDefault();
  get('enviar').disabled = true;
  try {
    if (mode === 'password' && get('repite').value !== get('nueva').value) throw new Error('Las claves nuevas deben coincidir.');
    const password = get('clave').value;
    await api(mode === 'register' ? 'register' : 'login', { name:get('nombre').value, email:get('correo').value, password });
    const answer = new URLSearchParams({ state });
    if (mode === 'password') {
      await api('account/password', { currentPassword:password, newPassword:get('nueva').value });
      answer.set('changed','1');
    } else {
      const result = await api('pages/grant', { challenge });
      answer.set('code',result.code);
    }
    location.replace(destination + '#/acceso?' + answer);
  } catch (error) { get('aviso').textContent = error.message; get('enviar').disabled = false; }
});
start().catch(error => { get('aviso').textContent = error.message; });
