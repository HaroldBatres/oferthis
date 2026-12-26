import { sql } from "../lib/db";

export default async function Home() {
  // Antes traía TODA la tabla con SELECT * en cada visita (mucho tráfico de Neon).
  const productos = (await sql`SELECT COUNT(*)::int AS total FROM productos`) as any;
  const total = productos[0]?.total ?? 0;

  return (
    <main className="p-10">
      <h1 className="text-3xl font-bold mb-6">Prueba de Neon</h1>
      <p className="mb-4">Productos encontrados: {total}</p>
    </main>
  );
}