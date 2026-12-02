"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { borrarComiteFacilapr } from "@/app/(panel)/facilapr/acciones";

/** Borra el comité entero. Sin vuelta atrás: se confirma escribiendo su dirección (o su nombre, si no tiene). */
export function BorrarComite({ aprId, slug, nombre, onBorrado }: { aprId: string; slug: string | null; nombre: string; onBorrado?: () => void }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const clave = slug ?? nombre;

  if (slug === "demostracion") return null;

  if (!abierto)
    return (
      <button type="button" onClick={() => setAbierto(true)} className="text-[12.5px] font-semibold text-[#C2261B] hover:underline">
        Eliminar comité
      </button>
    );

  function borrar() {
    setError(null);
    iniciar(async () => {
      const r = await borrarComiteFacilapr(aprId, texto);
      if (!r.ok) return setError(r.error);
      onBorrado?.();
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-2 rounded-xl bg-[#FDECEA] p-3">
      <label htmlFor={`borrar-${aprId}`} className="text-[12.5px] text-[#7A1A12]">
        Se borra todo, sin vuelta atrás. Escribe <strong>{clave}</strong>
      </label>
      <input
        id={`borrar-${aprId}`}
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        autoComplete="off"
        className="h-9 rounded-lg border border-[#F3B8B2] bg-white px-2 text-[13px]"
      />
      {error && <span className="text-[12px] text-[#C2261B]">{error}</span>}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={borrar}
          disabled={pendiente || texto.trim() !== clave}
          className="h-8 rounded-lg bg-[#C2261B] px-3 text-[12.5px] font-semibold text-white disabled:opacity-40"
        >
          {pendiente ? "Borrando…" : "Eliminar para siempre"}
        </button>
        <button type="button" onClick={() => { setAbierto(false); setTexto(""); setError(null); }} disabled={pendiente} className="h-8 rounded-lg px-3 text-[12.5px] font-semibold text-[#5E5A78]">
          Cancelar
        </button>
      </div>
    </div>
  );
}
