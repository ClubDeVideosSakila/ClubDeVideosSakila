import { createApp } from 'vue';
import App from './App.vue';

export function mountClub(services) {
  const app = createApp(App, { services });
  app.config.errorHandler = error => {
    console.error('Sakila:', error);
    const message = document.querySelector('#app-loading');
    if (message) { message.hidden = false; message.textContent = 'No se pudo mostrar la página. Recarga para volver a intentarlo.'; }
  };
  const { club } = app.mount('#app');
  return { app, club };
}
