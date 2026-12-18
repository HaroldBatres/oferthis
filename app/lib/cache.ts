import { unstable_cache } from "next/cache";

// Caché de datos compartida entre visitas. Evita repetir las mismas consultas
// a Neon en cada visita (bots incluidos) y baja la CPU de las funciones.
// Los precios se actualizan como mucho una vez al día, así que unos minutos
// de caché no afectan a lo que ve el usuario.
export const CACHE_PORTADA_S = 300;
export const CACHE_LISTADO_S = 300;
export const CACHE_PRODUCTO_S = 300;
export const CACHE_SITEMAP_S = 3600;

export function cached<A extends unknown[], R>(
  fn: (...args: A) => Promise<R>,
  key: string,
  revalidate: number,
) {
  return unstable_cache(fn, [key], { revalidate, tags: ["productos"] });
}
