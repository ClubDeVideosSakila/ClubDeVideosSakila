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
  const [path, search = ""] = window.location.hash.replace(/^#\/?/, "").split("?");
  const page = path === "inicio" || !Object.hasOwn(titles, path) ? "index" : path;

  return {
    page,
    query: new URLSearchParams(search)
  };
}
