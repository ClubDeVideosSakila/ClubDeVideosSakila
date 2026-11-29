/** Campos que usan las tarjetas del catálogo y el formulario de administración. */
export interface Pelicula {
  id: string;
  title: string;
  year: number | null;
  genres: string[];
  runtime: number | null;
  certification: string;
  poster: string;
  overview: string;
}
