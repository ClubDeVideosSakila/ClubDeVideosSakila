import type { Pelicula } from './tipos';
import { request } from './club.js';

export async function buscarFicha(id: string, userId: string): Promise<Pelicula> {
  const { movie } = await request('admin/lookup/' + encodeURIComponent(id), undefined, userId);
  return movie;
}
