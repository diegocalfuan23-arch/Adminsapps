"use client";

import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { CAMPO, ETIQUETA, Plegable } from "@/components/consola/asistente/piezas";
import { MAXIMO_INSTRUCCIONES, MAXIMO_NOMBRE, TEMAS, TONOS, type Ajustes } from "@/lib/asistente-comun";
import { cn } from "@/lib/utils";

/** Cómo se presenta el asistente en todos los comités y de qué temas habla. */
export function CapaGeneral({ ajustes, onCambiar }: { ajustes: Ajustes; onCambiar: (parte: Partial<Ajustes>) => void }) {
  const [abierto, setAbierto] = useState(false);

  return (
    <div>
      <div className="space-y-5 px-5 py-5 sm:px-8 md:space-y-7 md:py-6">
        <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
          <label className="block">
            <span className={ETIQUETA}>Nombre</span>
            <input value={ajustes.nombre} maxLength={MAXIMO_NOMBRE} onChange={(e) => onCambiar({ nombre: e.target.value })} className={cn(CAMPO, "mt-2 h-10")} />
          </label>
          <div>
            <span className={ETIQUETA}>Tono</span>
            <div className="mt-2 flex gap-1 rounded-xl bg-[#F3F2F8] p-1">
              {TONOS.map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={ajustes.tono === t}
                  onClick={() => onCambiar({ tono: t })}
                  className={cn("h-8 rounded-lg px-4 text-[12.5px] font-semibold transition", ajustes.tono === t ? "bg-white text-[#16132B] shadow-sm" : "text-[#6E6A86]")}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <div className="flex items-baseline justify-between">
            <span className={ETIQUETA}>Instrucciones</span>
          </div>
          <textarea
            value={ajustes.instrucciones}
            maxLength={MAXIMO_INSTRUCCIONES}
            onChange={(e) => onCambiar({ instrucciones: e.target.value })}
            aria-label="Instrucciones generales"
            className={cn(CAMPO, "mt-2 field-sizing-content min-h-36 resize-none py-3 leading-[1.7]")}
          />
        </div>

        <div>
          <Plegable titulo="Temas" resumen={`${TEMAS.length - ajustes.temasApagados.length} de ${TEMAS.length}`} abierto={abierto} onAbrir={() => setAbierto(!abierto)}>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {TEMAS.map((t) => {
                const on = !ajustes.temasApagados.includes(t);
                return (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={on}
                    // Se guarda en el orden de la lista, para que volver atrás no cuente como cambio.
                    onClick={() => onCambiar({ temasApagados: TEMAS.filter((x) => (x === t ? on : ajustes.temasApagados.includes(x))) })}
                    className={cn(
                      "inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[12.5px] font-medium ring-1 transition",
                      on ? "bg-[#16132B] text-white ring-[#16132B]" : "bg-white text-[#8D89A6] ring-[#E7E4F3] hover:text-[#16132B]"
                    )}
                  >
                    {on ? <Check className="size-3.5" strokeWidth={2.5} /> : <Plus className="size-3.5" />}
                    {t}
                  </button>
                );
              })}
            </div>
          </Plegable>
        </div>
      </div>
    </div>
  );
}
