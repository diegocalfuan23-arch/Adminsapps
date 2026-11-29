import { ChevronDown } from "lucide-react";
import type { Categoria } from "@/lib/asistente-comun";
import { cn } from "@/lib/utils";

export const CARTA = "rounded-[24px] border border-[#ECEAF3] bg-white shadow-[0_1px_2px_rgba(20,16,50,0.03),0_8px_24px_-12px_rgba(20,16,50,0.08)]";

export const COLOR_CATEGORIA: Record<Categoria, string> = { Estilo: "#7A5CFF", Aclaración: "#0EA5E9", Derivación: "#F59E0B", Seguridad: "#10B981" };

/** Las instrucciones de un comité, una por línea y sin la viñeta que traigan. */
export const lineas = (texto: string) =>
  texto
    .split("\n")
    .map((l) => l.trim().replace(/^(\d+[.)]|[-•*])\s+/, ""))
    .filter(Boolean);

/** La esfera que representa al asistente. */
export function Orbe({ lado }: { lado: number }) {
  return (
    <span aria-hidden className="relative block shrink-0 overflow-hidden rounded-full shadow-[0_14px_34px_-12px_rgba(58,12,227,0.55)]" style={{ width: lado, height: lado }}>
      <span className="absolute inset-0 bg-[conic-gradient(from_210deg,#3A0CE3,#8F7BFF,#C9BEFF,#FFC9A8,#8F7BFF,#3A0CE3)]" />
      <span className="absolute inset-[18%] rounded-full bg-white/30 blur-md" />
      <span className="absolute top-[16%] left-[22%] h-[30%] w-[40%] rounded-full bg-white/50 blur-sm" />
    </span>
  );
}

export const CAMPO =
  "w-full rounded-xl border border-[#E2DEF2] bg-white px-3.5 text-[13.5px] outline-none transition placeholder:text-[#B4B0C8] focus:border-[#3A0CE3] focus:ring-4 focus:ring-[#3A0CE3]/10";
export const ETIQUETA = "text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8D89A6]";

export function Interruptor({ on, onChange, disabled, nombre }: { on: boolean; onChange?: () => void; disabled?: boolean; nombre: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={nombre}
      disabled={disabled}
      onClick={onChange}
      className={cn("relative h-5 w-9 shrink-0 rounded-full transition disabled:cursor-not-allowed disabled:opacity-60", on ? "bg-[#3A0CE3]" : "bg-[#DCD8EC]")}
    >
      <span className={cn("absolute top-0.5 left-0 size-4 rounded-full bg-white shadow transition", on ? "translate-x-[18px]" : "translate-x-0.5")} />
    </button>
  );
}

/** En el teléfono se pliega; desde tablet está siempre abierto. */
export function Plegable({ titulo, resumen, abierto, onAbrir, children }: { titulo: string; resumen: string; abierto: boolean; onAbrir: () => void; children: React.ReactNode }) {
  return (
    <div className="max-md:rounded-2xl max-md:ring-1 max-md:ring-[#EEEBF6]">
      <button type="button" onClick={onAbrir} aria-expanded={abierto} className="flex w-full items-center gap-2 text-left max-md:px-4 max-md:py-3 md:pointer-events-none">
        <span className={ETIQUETA}>{titulo}</span>
        <span className="ml-auto text-[12px] text-[#8D89A6] md:hidden">{resumen}</span>
        <ChevronDown className={cn("size-4 text-[#A3A0B8] transition md:hidden", abierto && "rotate-180")} />
      </button>
      <div className={cn("max-md:px-3 max-md:pb-3", !abierto && "max-md:hidden")}>{children}</div>
    </div>
  );
}

