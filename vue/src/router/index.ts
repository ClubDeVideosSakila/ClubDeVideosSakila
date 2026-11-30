// Etiquetas de página para el título del documento y las rutas hash de la SPA.
export const titles = {
  index: "Inicio",
  catalogo: "Catálogo",
  pelicula: "Película",
  carrito: "Mi carrito",
  "mi-club": "Mi club",
  favoritos: "Favoritos",
  ayuda: "Ayuda",
  admin: "Administración", cuenta: "Mi cuenta"
};

export function readRoute(): { page: string; query: URLSearchParams } {
  // Convierte el hash actual en página y parámetros; las rutas desconocidas vuelven al inicio.
  const [path, search = ""] = window.location.hash.replace(/^#\/?/, "").split("?");
  const page = path === "inicio" || !Object.hasOwn(titles, path) ? "index" : path;

  return {
    page,
    query: new URLSearchParams(search)
  };
}
