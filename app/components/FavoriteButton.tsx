"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@clerk/nextjs";

type Props = {
  productId: number;
};

// Una sola petición a /api/favoritos por carga de página, compartida por todas
// las tarjetas (antes cada tarjeta lanzaba su propia consulta a Neon).
let favoritosPromise: Promise<number[]> | null = null;

function cargarFavoritos(): Promise<number[]> {
  if (!favoritosPromise) {
    favoritosPromise = fetch("/api/favoritos")
      .then((res) => res.json())
      .then((data) => (Array.isArray(data.favoritos) ? data.favoritos : []))
      .catch(() => {
        favoritosPromise = null;
        return [];
      });
  }
  return favoritosPromise;
}

export default function FavoriteButton({ productId }: Props) {
  const { isSignedIn } = useAuth();
  const [isFavorite, setIsFavorite] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isSignedIn) return;

    let activo = true;
    cargarFavoritos().then((favoritos) => {
      if (activo) setIsFavorite(favoritos.includes(productId));
    });
    return () => {
      activo = false;
    };
  }, [isSignedIn, productId]);

  const toggleFavorite = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!isSignedIn) {
      alert("Debes iniciar sesión para guardar favoritos");
      return;
    }

    setLoading(true);

    const action = isFavorite ? "remove" : "add";

    const res = await fetch("/api/favoritos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId, action }),
    });

    if (res.ok) {
      const nuevo = !isFavorite;
      setIsFavorite(nuevo);
      // Mantener al día la lista compartida para otras tarjetas del mismo producto.
      favoritosPromise = cargarFavoritos().then((favoritos) =>
        nuevo
          ? Array.from(new Set([...favoritos, productId]))
          : favoritos.filter((id) => id !== productId)
      );
    }

    setLoading(false);
  };

  return (
    <button
      onClick={toggleFavorite}
      disabled={loading}
      className="text-2xl hover:scale-110 transition"
      title={isFavorite ? "Quitar de favoritos" : "Añadir a favoritos"}
    >
      {isFavorite ? "❤️" : "🤍"}
    </button>
  );
}