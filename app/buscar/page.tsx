import Footer from "../../components/Footer";
import ProductCard from "../components/ProductCard";
import { sql } from "../lib/db";
import { cached, CACHE_BUSQUEDA_S } from "../lib/cache";

// Columnas de las tarjetas + autor (se usa para el filtro ?autor=).
const COLUMNAS_BUSQUEDA =
  "id, nombre, tienda, precio, antes, descuento, categoria, imagen, url, autor";

// La búsqueda no tenía caché: cada visita (o bot) consultaba Neon.
const getTodosLosChollos = cached(
  async () =>
    (await sql`
      SELECT ${sql.unsafe(COLUMNAS_BUSQUEDA)} FROM productos
      WHERE disponible IS DISTINCT FROM false
        AND imagen IS NOT NULL
      ORDER BY id DESC
      LIMIT 80
    `) as any[],
  "buscar-todos",
  CACHE_BUSQUEDA_S,
);

const getResultadosBusqueda = cached(
  async (query: string) =>
    (await sql`
      SELECT ${sql.unsafe(COLUMNAS_BUSQUEDA)} FROM productos
      WHERE disponible IS DISTINCT FROM false
        AND (
          nombre ILIKE ${"%" + query + "%"}
          OR categoria ILIKE ${"%" + query + "%"}
          OR tienda ILIKE ${"%" + query + "%"}
          OR COALESCE(autor, '') ILIKE ${"%" + query + "%"}
        )
      ORDER BY id DESC
      LIMIT 80
    `) as any[],
  "buscar-q",
  CACHE_BUSQUEDA_S,
);
import { searchEbayOfertas } from "../services/ebay";

type Props = {
  searchParams: Promise<{
    q?: string;
    autor?: string;
    min?: string;
    max?: string;
    orden?: string;
  }>;
};

function parsePrecio(p: unknown) {
  return (
    parseFloat(
      String(p || "0")
        .replace("€", "")
        .replace(",", ".")
        .replace(/[^\d.-]/g, "")
    ) || 0
  );
}

export default async function BuscarPage({ searchParams }: Props) {
  const { q, autor, min, max, orden } = await searchParams;
  const query = (q || "").trim();
  const autorQ = (autor || "").trim().toLowerCase();
  const minN = min ? parseFloat(min) : null;
  const maxN = max ? parseFloat(max) : null;

  if (!query) {
    let todos = [...(await getTodosLosChollos())];

    if (autorQ) {
      todos = todos.filter((p) =>
        String(p.autor || "").toLowerCase().includes(autorQ)
      );
    }

    if (minN != null && !Number.isNaN(minN)) {
      todos = todos.filter((p) => parsePrecio(p.precio) >= minN);
    }

    if (maxN != null && !Number.isNaN(maxN)) {
      todos = todos.filter((p) => parsePrecio(p.precio) <= maxN);
    }

    if (orden === "precio") {
      todos = [...todos].sort(
        (a, b) => parsePrecio(a.precio) - parsePrecio(b.precio)
      );
    } else if (orden === "descuento") {
      todos = [...todos].sort((a, b) => {
        const da = parseInt(String(a.descuento || "").replace(/\D/g, "") || "0");
        const db = parseInt(String(b.descuento || "").replace(/\D/g, "") || "0");
        return db - da;
      });
    }

    return (
      <>
        <main className="mx-auto max-w-7xl px-4 py-10">
          <h1 className="text-2xl font-bold text-white">Todos los chollos</h1>
          <p className="mt-1 text-sm text-gray-400">{todos.length} ofertas</p>

          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
            {todos.map((p: any) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>

          {todos.length === 0 && (
            <p className="mt-8 text-gray-400">No hay ofertas disponibles.</p>
          )}
        </main>
        <Footer />
      </>
    );
  }

  let locales = [...(await getResultadosBusqueda(query))];

  if (autorQ) {
    locales = locales.filter((p) =>
      String(p.autor || "").toLowerCase().includes(autorQ)
    );
  }

  if (minN != null && !Number.isNaN(minN)) {
    locales = locales.filter((p) => parsePrecio(p.precio) >= minN);
  }

  if (maxN != null && !Number.isNaN(maxN)) {
    locales = locales.filter((p) => parsePrecio(p.precio) <= maxN);
  }

  if (orden === "precio") {
    locales = [...locales].sort(
      (a, b) => parsePrecio(a.precio) - parsePrecio(b.precio)
    );
  } else if (orden === "descuento") {
    locales = [...locales].sort((a, b) => {
      const da = parseInt(String(a.descuento || "").replace(/\D/g, "") || "0");
      const db = parseInt(String(b.descuento || "").replace(/\D/g, "") || "0");
      return db - da;
    });
  }

  let ebay: Awaited<ReturnType<typeof searchEbayOfertas>> = [];
  try {
    ebay = await searchEbayOfertas(query, 40);
  } catch (e) {
    console.error("Búsqueda eBay:", e);
  }

  const vistos = new Set(
    locales.map((p) => String(p.nombre || "").toLowerCase())
  );
  const ebayUnicos = ebay.filter((item) => {
    const key = String(item.title || "").toLowerCase();
    if (vistos.has(key)) return false;
    vistos.add(key);
    return true;
  });

  const total = locales.length + ebayUnicos.length;

  return (
    <>
      <main className="mx-auto max-w-7xl px-4 py-10">
        <h1 className="text-2xl font-bold text-white">
          Resultados para “{query}”
        </h1>
        <p className="mt-1 text-sm text-gray-400">{total} ofertas</p>

        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
          {locales.map((p: any) => (
            <ProductCard key={p.id} product={p} />
          ))}

          {ebayUnicos.map((item: any) => (
            <ProductCard
              key={`ebay-${item.itemId || item.title}`}
              product={{
                nombre: item.title,
                imagen: item.imagen,
                precio: item.precio,
                antes: item.antes,
                descuento: item.descuento,
                tienda: "eBay",
                url: item.url,
              }}
            />
          ))}
        </div>

        {total === 0 && (
          <p className="mt-8 text-gray-400">No hay resultados con esos filtros.</p>
        )}
      </main>
      <Footer />
    </>
  );
}