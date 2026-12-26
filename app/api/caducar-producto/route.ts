import { NextRequest, NextResponse } from "next/server";
import { sql } from "../../lib/db";

import { requireAdmin } from "../../lib/requireAdmin";
import { invalidarCacheProductos } from "../../lib/cache";

export async function POST(request: NextRequest) {
  const denied = await requireAdmin();
  if (denied) return denied;

  try {
    const { id } = await request.json();

    if (!id) {
      return NextResponse.json(
        { error: "Falta el id del producto" },
        { status: 400 }
      );
    }

    await sql`
      UPDATE productos
      SET disponible = false
      WHERE id = ${id}
    `;

    invalidarCacheProductos();
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Error al caducar el producto" },
      { status: 500 }
    );
  }
}