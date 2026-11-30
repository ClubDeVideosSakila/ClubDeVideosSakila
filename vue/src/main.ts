import { mountClub } from './mount.js';
import { finishAccess } from './api/acceso-pages.js';

async function start() {
  let notice = '';
  try { notice = await finishAccess(); }
  catch (error) { notice = error instanceof Error ? error.message : 'No se pudo completar el acceso.'; }
  const { club } = mountClub();
  if (notice) club.accountMessage = notice;
}
start();
