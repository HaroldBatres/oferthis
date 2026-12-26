import Link from "next/link";
import Image from "next/image";
import ShareButton from "../../components/ShareButton";
import Footer from "../../../components/Footer";
import { sql } from "../../lib/db";
import { cache } from "react";
import { cached, CACHE_PRODUCTO_S, COLUMNAS_TARJETA } from "../../lib/cache";

// Columnas que usan la ficha y sus metadatos. Se dejan fuera historial_precios,
// autor, etiqueta, etc., que la ficha no muestra.
const COLUMNAS_FICHA =
  "id, nombre, tienda, precio, antes, descuento, categoria, imagen, imagenes, url, descripcion, caracteristicas, disponible, entrega";

// Una sola consulta por producto, compartida entre generateMetadata y la página, y cacheada 3 horas.
const getProductoCached = cached(
  async (id: number) =>
    (await sql`SELECT ${sql.unsafe(COLUMNAS_FICHA)} FROM productos WHERE id = ${id}`) as any[],
  "producto-por-id",
  CACHE_PRODUCTO_S,
);
const getProducto = cache(async (id: number) => (await getProductoCached(id))[0]);

const getRelacionados = cached(
  async (categoria: string, id: number) =>
    (await sql`
      SELECT ${sql.unsafe(COLUMNAS_TARJETA)} FROM productos
      WHERE categoria = ${categoria}
        AND id != ${id}
        AND (disponible = true OR disponible IS NULL)
      LIMIT 4
    `) as any[],
  "producto-relacionados",
  CACHE_PRODUCTO_S,
);
import PriceAlertButton from "../../components/PriceAlertButton";
import VoteButtons from "../../components/VoteButtons";
import Comments from "../../components/Comments";
import ProductImageGallery from "../../components/ProductImageGallery";
import BackToOffers from "../../components/BackToOffers";
import { getTranslations } from "next-intl/server";
import ProductGallery from "../../components/ProductGallery";
import ProductCard from "@/app/components/ProductCard";

type Props = {
  params: Promise<{ id: string }>;
};

const SITE_URL = "https://www.oferthis.com";

function tieneDescuento(descuento: unknown): boolean {
  const n = parseInt(String(descuento ?? "").replace(/[^0-9]/g, ""), 10);
  return !Number.isNaN(n) && n > 0;
}

function imagenAbsoluta(imagen: unknown): string | undefined {
  const src = imagen ? String(imagen) : "";
  if (!src) return undefined;
  if (src.startsWith("http")) return src;
  return `${SITE_URL}${src.startsWith("/") ? "" : "/"}${src}`;
}

export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const producto: any = await getProducto(Number(id));
  // El layout ya añade " | Oferthis" con su plantilla de título.
  if (!producto) return { title: "Producto no encontrado" };

  const nombre = String(producto.nombre ?? "Producto");
  const url = `${SITE_URL}/producto/${producto.id}`;
  const description = `Oferta de ${nombre} en ${producto.tienda}. Precio: ${producto.precio}`;
  const imagen = imagenAbsoluta(producto.imagen);
  const images = imagen ? [{ url: imagen, alt: nombre }] : undefined;

  return {
    title: nombre,
    description,
    alternates: { canonical: url },
    openGraph: {
      title: nombre,
      description,
      url,
      siteName: "Oferthis",
      locale: "es_ES",
      type: "website",
      ...(images ? { images } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: nombre,
      description,
      ...(imagen ? { images: [imagen] } : {}),
    },
  };
}

export default async function ProductoPage({ params }: Props) {
  const { id } = await params;
  const producto: any = await getProducto(Number(id));
  const t = await getTranslations("Product");

  if (!producto) {
    return (
      <>
        <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 md:py-16">
          <h1 className="text-3xl font-bold text-gray-900">{t("notFound")}</h1>
        </main>
        <Footer />
      </>
    );
  }

  const titulo = String(producto.nombre ?? "Producto sin nombre");
  const descripcion = producto.descripcion ? String(producto.descripcion) : "";
  const caracteristicas = producto.caracteristicas
    ? String(producto.caracteristicas)
    : "";

  const fichaLineas = (
    caracteristicas && caracteristicas !== "[sin ficha eBay]"
      ? caracteristicas.split(/\n+/)
      : titulo.split(/[,;]/)
  )
    .map((l) => l.trim())
    .filter((l) => l.length > 6);

  const precioActual =
    parseFloat(String(producto.precio || "0").replace("€", "").replace(",", ".")) || 0;
  const precioAnterior =
    parseFloat(String(producto.antes || "0").replace("€", "").replace(",", ".")) || 0;
  const ahorro = precioAnterior > precioActual ? precioAnterior - precioActual : 0;
  const porcentajeAhorro =
    precioAnterior > 0 ? Math.round((ahorro / precioAnterior) * 100) : 0;

  const relacionados = await getRelacionados(producto.categoria, producto.id);

  const lineasDescripcion = descripcion
    ? descripcion.split(/\n+/).map((l) => l.trim()).filter(Boolean)
    : [];

  const imagenLd = imagenAbsoluta(producto.imagen);
  const jsonLd: Record<string, any> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: titulo,
    url: `${SITE_URL}/producto/${producto.id}`,
    ...(imagenLd ? { image: [imagenLd] } : {}),
    ...(descripcion ? { description: descripcion.slice(0, 500) } : {}),
    ...(producto.categoria ? { category: String(producto.categoria) } : {}),
  };
  if (precioActual > 0) {
    jsonLd.offers = {
      "@type": "Offer",
      price: precioActual.toFixed(2),
      priceCurrency: "EUR",
      availability:
        producto.disponible === false
          ? "https://schema.org/OutOfStock"
          : "https://schema.org/InStock",
      url: `${SITE_URL}/producto/${producto.id}`,
      ...(producto.tienda
        ? { seller: { "@type": "Organization", name: String(producto.tienda) } }
        : {}),
    };
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 md:py-16 bg-white text-gray-900">
        <BackToOffers />

        <div className="grid grid-cols-1 lg:grid-cols-[0.85fr_1.4fr_1fr] gap-6 lg:gap-8 items-start">
          <div className="order-2 lg:order-1 min-w-0">
            {fichaLineas.length > 0 ? (
              <section>
                <h2 className="text-base font-bold text-gray-900 mb-3 border-b border-gray-200 pb-2">
                  {t("features")}
                </h2>
                <ul className="text-sm text-gray-800 leading-relaxed space-y-2 list-disc pl-5">
                  {fichaLineas.map((linea, i) => (
                    <li key={i}>{linea}</li>
                  ))}
                </ul>
              </section>
            ) : (
              <p className="text-sm text-gray-400">{t("noFeatures")}</p>
            )}
          </div>

          <div className="order-1 lg:order-2 min-w-0">
            <ProductImageGallery
              imagenes={[
                producto.imagen,
                ...(Array.isArray(producto.imagenes) ? producto.imagenes : []),
              ].filter((foto, i, arr) => foto && arr.indexOf(foto) === i)}
              alt={titulo}
            />
          </div>

          <div className="order-3 min-w-0">
            {tieneDescuento(producto.descuento) ? (
              <span className="inline-block bg-red-500 text-white px-3 py-1 rounded text-sm font-bold">
                {producto.descuento}
              </span>
            ) : null}

            <p className="mt-3 text-sm text-gray-500">
              {t("ref", { id: producto.id })}
            </p>

            <h1 className="mt-2 text-2xl md:text-3xl font-extrabold text-gray-900 leading-snug">
              {titulo}
            </h1>

            <p className="mt-4 text-lg text-gray-800">
              {t("soldBy")}{" "}
              <span className="font-bold text-orange-500">{producto.tienda}</span>
            </p>

            {producto.categoria ? (
              <span className="mt-3 inline-block bg-blue-100 text-blue-700 px-3 py-1 rounded-full text-sm font-semibold">
                📂 {producto.categoria}
              </span>
            ) : null}

            {producto.disponible !== false ? (
              <p className="mt-3 font-semibold text-green-600">
                ✅ {t("available")}
              </p>
            ) : (
              <p className="mt-3 font-semibold text-red-600">
                ❌ {t("soldOut")}
              </p>
            )}

            {producto.entrega ? (
              <p className="mt-3 text-sm text-gray-700">🚚 {producto.entrega}</p>
            ) : null}

            <div className="mt-6 p-5 bg-orange-50 rounded-2xl border border-orange-100">
              <div className="flex items-end gap-3">
                <span className="text-4xl font-bold text-orange-500">
                  {producto.precio}
                </span>
                {producto.antes ? (
                  <span className="text-lg text-gray-400 line-through mb-1">
                    {producto.antes}
                  </span>
                ) : null}
              </div>
              {ahorro > 0 ? (
                <p className="mt-2 text-green-600 font-semibold">
                  {t("youSave", {
                    amount: ahorro.toFixed(2).replace(".", ","),
                    percent: porcentajeAhorro,
                  })}
                </p>
              ) : null}
            </div>

            <div className="mt-6 flex flex-col sm:flex-row gap-3">
              {producto.url ? (
                <a
                  href={producto.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 text-center bg-orange-500 hover:bg-orange-600 text-white px-6 py-3.5 rounded-xl text-lg font-bold transition shadow-sm"
                >
                  {t("buyOn", { tienda: producto.tienda })}
                </a>
              ) : null}
              <ShareButton />
            </div>

            <div className="mt-4 space-y-3">
              <PriceAlertButton
                productId={producto.id}
                precioActual={producto.precio}
              />
              <VoteButtons productId={producto.id} />
            </div>
          </div>
        </div>

        {lineasDescripcion.length > 0 ? (
          <div className="mt-12 max-w-3xl mx-auto px-4 sm:px-8">
            <section>
              <h2 className="text-lg font-bold text-gray-900 mb-4 border-b border-gray-200 pb-2">
                {t("description")}
              </h2>
              <div className="space-y-3 text-sm text-gray-700 leading-relaxed">
                {lineasDescripcion.map((linea, i) => {
                  if (linea.startsWith("### ")) {
                    return (
                      <h3 key={i} className="text-base font-bold text-gray-900 mt-6 mb-2">
                        {linea.replace(/^###\s*/, "")}
                      </h3>
                    );
                  }
                  if (linea.startsWith("- ")) {
                    return (
                      <p key={i} className="pl-1">
                        {linea}
                      </p>
                    );
                  }
                  return <p key={i}>{linea}</p>;
                })}
              </div>
            </section>
          </div>
        ) : null}

        {relacionados.length > 0 ? (
          <div className="mt-10">
            <h2 className="mb-6 text-2xl font-bold text-gray-900">{t("related")}</h2>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {relacionados.map((item: any) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          </div>
        ) : null}

        <Comments productoId={producto.id} />
      </main>
      <Footer />
    </>
  );
}