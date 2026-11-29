"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/** Una ventana sobre la pantalla: al centro, o como panel pegado a la derecha. */
export function Ventana({
  titulo,
  detalle,
  lado,
  onCerrar,
  children,
}: {
  titulo: string;
  detalle?: string;
  lado?: boolean;
  onCerrar: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={titulo}
      onClose={onCerrar}
      // Solo el fondo: un clic dentro llega desde algún hijo.
      onClick={(e) => e.target === e.currentTarget && onCerrar()}
      className={cn(
        "overflow-hidden bg-white p-0 text-[#16132B] shadow-2xl backdrop:bg-[#16132B]/25",
        lado
          ? "fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-[420px] sm:inset-y-3 sm:right-3 sm:h-[calc(100dvh-24px)] sm:rounded-[24px]"
          : "m-auto w-[calc(100vw-24px)] max-w-[560px] rounded-[24px]"
      )}
    >
      <div className={cn("flex flex-col", lado ? "h-full" : "max-h-[90dvh]")}>
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#F0EEF8] px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-[16px] font-semibold">{titulo}</h2>
            {detalle && <p className="text-[12.5px] text-[#8D89A6]">{detalle}</p>}
          </div>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="grid size-8 shrink-0 place-items-center rounded-lg text-[#8D89A6] hover:bg-[#F3F2F8]">
            <X className="size-4" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
