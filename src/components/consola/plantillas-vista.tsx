"use client";

import { useState, useTransition } from "react";
import { Loader2, Plus } from "lucide-react";
import { TARJETA } from "@/components/consola/piezas";
import { plantillasFacilapr, type DatosPlantillas } from "@/app/(panel)/facilapr/plantillas/acciones";
import { cn } from "@/lib/utils";

const ESTADO: Record<string, { texto: string; chip: string }> = {
  APPROVED: { texto: "Aprobada", chip: "bg-emerald-50 text-emerald-700" },
  PENDING: { texto: "En revisión", chip: "bg-amber-50 text-amber-700" },
  IN_APPEAL: { texto: "En apelación", chip: "bg-amber-50 text-amber-700" },
  REJECTED: { texto: "Rechazada", chip: "bg-rose-50 text-rose-700" },
  PAUSED: { texto: "Pausada", chip: "bg-rose-50 text-rose-700" },
  DISABLED: { texto: "Desactivada", chip: "bg-rose-50 text-rose-700" },
};

export function PlantillasVista({ inicial }: { inicial: DatosPlantillas }) {
  const [datos, setDatos] = useState(inicial);
  const [error, setError] = useState<string | null>(null);
  const [creando, setCreando] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  const faltan = datos.propias.filter((n) => !datos.plantillas.some((p) => p.nombre === n));
  const filas = [...datos.plantillas].sort((a, b) => a.nombre.localeCompare(b.nombre));

  function crear(nombre: string) {
    setError(null);
    setCreando(nombre);
    iniciar(async () => {
      const r = await plantillasFacilapr(nombre);
      if (r.ok) setDatos(r.datos);
      else setError(r.error);
      setCreando(null);
    });
  }

  return (
    <>
      <header>
        <h1 className="text-[28px] font-semibold tracking-[-0.025em] sm:text-[32px]">Plantillas</h1>
        <p className="text-[14.5px] text-[#8D89A6]">WhatsApp del número de Facilapr</p>
      </header>

      {error && <p className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}

      {faltan.length > 0 && (
        <section className={cn(TARJETA, "mt-6 p-6")}>
          <h2 className="text-[17px] font-semibold tracking-tight">Sin crear</h2>
          <ul className="mt-4 flex flex-col gap-2">
            {faltan.map((n) => (
              <li key={n} className="flex items-center justify-between gap-4 rounded-2xl bg-[#F5F4FA] px-4 py-3">
                <span className="font-mono text-[14px]">{n}</span>
                <button
                  type="button"
                  disabled={pendiente}
                  onClick={() => crear(n)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#3A0CE3] px-4 py-2 text-[13.5px] font-medium text-white disabled:opacity-60"
                >
                  {creando === n ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
                  Crear
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={cn(TARJETA, "mt-6 overflow-hidden")}>
        <table className="w-full text-left text-[14px]">
          <thead className="text-[12.5px] text-[#8D89A6]">
            <tr>
              <th className="px-6 py-4 font-medium">Nombre</th>
              <th className="px-6 py-4 font-medium">Idioma</th>
              <th className="px-6 py-4 font-medium">Estado</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((p) => {
              const e = ESTADO[p.estado] ?? { texto: p.estado, chip: "bg-[#F5F4FA] text-[#6E6A86]" };
              return (
                <tr key={`${p.nombre}-${p.idioma}`} className="border-t border-[#F0EEF8]">
                  <td className="px-6 py-4 font-mono">{p.nombre}</td>
                  <td className="px-6 py-4 text-[#6E6A86]">{p.idioma}</td>
                  <td className="px-6 py-4">
                    <span className={cn("rounded-full px-2 py-1 text-[12.5px] font-medium", e.chip)}>{e.texto}</span>
                    {p.motivo && <span className="ml-2 text-[12.5px] text-[#8D89A6]">{p.motivo}</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </>
  );
}
