import { revalidateTag, unstable_cache } from "next/cache";

// Caché de datos compartida entre visitas. Evita repetir las mismas consultas
// a Neon en cada visita (bots incluidos) y baja la CPU y el tráfico de salida
// de Neon. Los precios se actualizan como mucho una vez al día, así que unas
// horas de caché no afectan a lo que ve el usuario.
//
// Ojo: la caché de datos de Next.js NO guarda resultados de más de 2 MB
// ("items over 2MB can not be cached"). Por eso todas las consultas cacheadas
// piden solo las columnas de las tarjetas y tienen un límite de filas.
export const CACHE_PORTADA_S = 10800; // 3 horas
export const CACHE_LISTADO_S = 21600; // 6 horas
export const CACHE_PRODUCTO_S = 10800; // 3 horas
export const CACHE_BUSQUEDA_S = 10800; // 3 horas
export const CACHE_SITEMAP_S = 86400; // 24 horas

export const TAG_PRODUCTOS = "productos";

export function cached<A extends unknown[], R>(
  fn: (...args: A) => Promise<R>,
  key: string,
  revalidate: number,
) {
  return unstable_cache(fn, [key], { revalidate, tags: [TAG_PRODUCTOS] });
}

// Llamar tras cualquier escritura de productos hecha por el admin, para que
// portada, categorías, tiendas, fichas, búsqueda y sitemap se refresquen ya.
export function invalidarCacheProductos() {
  revalidateTag(TAG_PRODUCTOS, { expire: 0 });
}

// Columnas que usan las tarjetas de producto (portada, categorías, tiendas,
// búsqueda, favoritos y relacionados). Evita traer descripcion, caracteristicas,
// imagenes, historial_precios, etc., que no se ven en los listados.
export const COLUMNAS_TARJETA =
  "id, nombre, tienda, precio, antes, descuento, categoria, imagen, url";

// Tope de filas por listado cacheado. Con solo las columnas de tarjeta, 1500
// filas ocupan bastante menos de 2 MB, así que la caché siempre puede guardarlas.
export const LIMITE_LISTADO = 1500;
