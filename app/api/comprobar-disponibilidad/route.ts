import { NextRequest, NextResponse } from "next/server";
import { comprobarTodosLosProductos } from "../../services/comprobarDisponibilidad";

// Misma protección que el resto de crons: solo Vercel Cron (Authorization: Bearer CRON_SECRET)
// o una prueba manual con ?secret=CRON_SECRET. Sin CRON_SECRET configurado, se rechaza todo.
function autorizado(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;

  const authHeader = request.headers.get("authorization");
  if (authHeader === `Bearer ${secret}`) return true;

  const url = new URL(request.url);
  if (url.searchParams.get("secret") === secret) return true;

  return false;
}

export async function GET(request: NextRequest) {
  if (!autorizado(request)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const resultados = await comprobarTodosLosProductos();

    return NextResponse.json({
      ok: true,
      message: "Comprobación terminada",
      resultados,
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        ok: false,
        error: error.message || "Error desconocido",
      },
      { status: 500 }
    );
  }
}