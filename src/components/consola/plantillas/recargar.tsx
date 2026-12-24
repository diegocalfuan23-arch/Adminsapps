"use client";

import { useState, useTransition } from "react";
import { Building2, Gift, Loader2, Minus, Plus, ReceiptText } from "lucide-react";
import { toast } from "sonner";

import { recargarMensajes } from "@/app/(panel)/facilapr/plantillas/acciones";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { ComiteUso } from "@/lib/plantillas-consola";
import { cn } from "@/lib/utils";
import { n, nombreCorto } from "./comun";

type Categoria = "UTILIDAD" | "MARKETING";

/** Precio neto por mensaje y descuento por plan. Facilapr calcula el total de verdad (lib/recargas-whatsapp.ts): si cambias esto, cámbialo allá también. */
const PRECIO_MENSAJE: Record<Categoria, number> = { UTILIDAD: 30, MARKETING: 110 };
const DESCUENTO_PLAN: Record<string, number> = { BASICO: 0, ESTANDAR: 0.1, PREMIUM: 0.2 };
const NOMBRE_PLAN: Record<string, string> = { BASICO: "Pequeño", ESTANDAR: "Estándar", PREMIUM: "Grande" };
const PAQUETES = [100, 250, 500, 1000];
const IVA = 0.19;
const MAX = 20_000;

const clp = (v: number) => `$${Math.round(v).toLocaleString("es-CL")}`;

export function RecargarDialog({ open, onOpenChange, ...resto }: { open: boolean; onOpenChange: (o: boolean) => void } & Omit<CuerpoProps, "cerrar">) {
  // El contenido se monta al abrir y se desmonta al cerrar: cada vez parte con sus valores de inicio.
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto p-0 sm:max-w-[520px]">
        <Cuerpo {...resto} cerrar={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

type CuerpoProps = {
  /** Solo los que pueden recargarse (no están en la prueba gratis). */
  comites: ComiteUso[];
  inicial?: string;
  /** Lo que lleva cada comité este mes. */
  uso: Record<string, number>;
  alRecargar: (aprId: string, cantidad: number) => void;
  cerrar: () => void;
};

function Cuerpo({
  comites,
  inicial,
  uso,
  alRecargar,
  cerrar,
}: CuerpoProps) {
  const primero = comites[0]?.id ?? "";
  const [comite, setComite] = useState(inicial ?? primero);
  const [categoria, setCategoria] = useState<Categoria>("UTILIDAD");
  const [cantidad, setCantidad] = useState(500);
  const [cobro, setCobro] = useState<"COMITE" | "CORTESIA">("COMITE");
  const [motivo, setMotivo] = useState("");
  const [enviando, iniciar] = useTransition();

  const c = comites.find((x) => x.id === comite);
  if (!c) return null;
  const cuota = c.cuota + c.extra;
  const mes = uso[c.id] ?? 0;
  const pc = cuota ? Math.min(100, Math.round((mes / cuota) * 100)) : 0;
  const desc = DESCUENTO_PLAN[c.plan] ?? 0;
  const unitario = PRECIO_MENSAJE[categoria] * (1 - desc);
  const neto = cobro === "CORTESIA" ? 0 : unitario * cantidad;
  const iva = neto * IVA;
  const total = neto + iva;
  const valida = cantidad >= 1 && cantidad <= MAX;
  const fijar = (v: number) => setCantidad(Math.max(0, Math.min(MAX, Math.round(v) || 0)));

  const confirmar = () =>
    iniciar(async () => {
      const r = await recargarMensajes({ aprId: c.id, cantidad, categoria, cobro, motivo: motivo.trim() || undefined }).catch(() => ({ ok: false as const, error: "No se pudo recargar." }));
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      toast.success(`${nombreCorto(c.nombre)}: +${n(cantidad)} mensajes`, {
        description: cobro === "CORTESIA" ? `Cortesía${motivo.trim() ? ` · ${motivo.trim()}` : ""}, sin costo.` : `Queda por cobrar ${clp(r.total)} con IVA.`,
      });
      alRecargar(c.id, cantidad);
      cerrar();
    });

  return (
    <>
        <DialogHeader className="px-6 pt-6 pb-5">
          <DialogTitle className="text-deep text-[20px]">Recargar mensajes</DialogTitle>
          <DialogDescription>Se suman a lo que incluye su plan.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-5 px-6">
          <div className="grid gap-1.5">
            <label htmlFor="rc-comite" className="text-deep text-[13px] font-semibold">
              Comité
            </label>
            <select
              id="rc-comite"
              value={comite}
              onChange={(e) => setComite(e.target.value)}
              className="text-deep h-11 w-full rounded-xl border border-[#e6e4f1] bg-white px-3 text-[14px] font-medium outline-none focus-visible:border-primary focus-visible:shadow-[0_0_0_3px_rgb(54_7_243/0.10)]"
            >
              {comites.map((x) => (
                <option key={x.id} value={x.id}>
                  {nombreCorto(x.nombre)} · {NOMBRE_PLAN[x.plan] ?? x.plan}
                </option>
              ))}
            </select>
            <div className="mt-1 grid gap-1.5 rounded-xl bg-[#faf9ff] px-3.5 py-3">
              <div className="flex items-center justify-between gap-3 text-[12.5px]">
                <span className="text-muted-foreground">
                  Usados <b className="text-deep font-semibold tabular-nums">{n(mes)}</b> de {n(cuota)}
                  {c.extra > 0 && <span className="ml-1.5 font-semibold text-[#0b7a46]">+{n(c.extra)} de recargas</span>}
                </span>
                <Badge variant="muted" size="pill">
                  Plan {NOMBRE_PLAN[c.plan] ?? c.plan}
                </Badge>
              </div>
              <Progress value={pc} tone={pc >= 90 ? "danger" : pc >= 75 ? "warning" : "primary"} className="h-1.5" aria-label={`${pc}% de la cuota`} />
            </div>
          </div>

          <div className="grid gap-1.5">
            <span className="text-deep text-[13px] font-semibold">Tipo de mensaje</span>
            <ToggleGroup type="single" variant="segmented" value={categoria} onValueChange={(v) => v && setCategoria(v as Categoria)} className="w-full [&>*]:data-[variant=segmented]:flex-1" aria-label="Tipo de mensaje">
              {(["UTILIDAD", "MARKETING"] as const).map((k) => (
                <ToggleGroupItem key={k} value={k}>
                  {k === "UTILIDAD" ? "Utilidad" : "Marketing"}
                  <span className="text-muted-foreground ml-1.5 text-[12px] font-medium tabular-nums">{clp(PRECIO_MENSAJE[k] * (1 - desc))}</span>
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>

          <div className="grid gap-1.5">
            <label htmlFor="rc-cantidad" className="text-deep text-[13px] font-semibold">
              Cantidad
            </label>
            <div className="grid grid-cols-4 gap-2">
              {PAQUETES.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setCantidad(p)}
                  aria-pressed={cantidad === p}
                  className={cn(
                    "h-11 rounded-xl border text-[14px] font-semibold transition-colors",
                    cantidad === p ? "border-primary bg-[#f3f0ff] text-primary shadow-[0_0_0_3px_rgb(54_7_243/0.10)]" : "text-deep border-[#e6e4f1] bg-white hover:border-[#cfcbe6]",
                  )}
                >
                  {n(p)}
                </button>
              ))}
            </div>
            <div className="mt-1 flex items-center gap-2">
              <Button type="button" variant="outline" size="icon" className="size-11 rounded-xl" aria-label="Restar 50" onClick={() => fijar(cantidad - 50)}>
                <Minus />
              </Button>
              <Input id="rc-cantidad" inputMode="numeric" value={cantidad ? n(cantidad) : ""} onChange={(e) => fijar(Number(e.target.value.replace(/\D/g, "")))} placeholder="Otra cantidad" aria-invalid={!valida} className="h-11 flex-1 rounded-xl text-center text-[15px] font-semibold" />
              <Button type="button" variant="outline" size="icon" className="size-11 rounded-xl" aria-label="Sumar 50" onClick={() => fijar(cantidad + 50)}>
                <Plus />
              </Button>
            </div>
          </div>

          <div className="grid gap-1.5">
            <span className="text-deep text-[13px] font-semibold">Cobro</span>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Cobro">
              {(
                [
                  { v: "COMITE", t: "Al comité", s: "Queda por cobrar", I: ReceiptText },
                  { v: "CORTESIA", t: "Cortesía", s: "Sin costo", I: Gift },
                ] as const
              ).map(({ v, t, s, I }) => (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={cobro === v}
                  onClick={() => setCobro(v)}
                  className={cn(
                    "flex items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors",
                    cobro === v ? "border-primary bg-[#f3f0ff] shadow-[0_0_0_3px_rgb(54_7_243/0.10)]" : "border-[#e6e4f1] bg-white hover:border-[#cfcbe6]",
                  )}
                >
                  <span className={cn("grid size-9 flex-none place-items-center rounded-lg max-[400px]:hidden", cobro === v ? "bg-primary text-white" : "bg-lav text-primary")}>
                    <I className="size-[18px]" />
                  </span>
                  <span className="min-w-0">
                    <span className="text-deep block text-[14px] font-semibold">{t}</span>
                    <span className="text-muted-foreground block text-[12px] leading-tight">{s}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-1.5">
            <label htmlFor="rc-motivo" className="text-deep text-[13px] font-semibold">
              Motivo
            </label>
            <Input id="rc-motivo" value={motivo} maxLength={120} onChange={(e) => setMotivo(e.target.value)} placeholder={cobro === "CORTESIA" ? "Ej.: Felices fiestas" : "Opcional"} className="h-11 rounded-xl" />
          </div>
        </div>

        <div className="mx-6 mt-5 rounded-2xl border border-[#ece9f8] bg-[#faf9ff] p-4">
          <dl className="grid gap-1.5 text-[13.5px]">
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">
                {n(cantidad)} × {clp(unitario)}
                {desc > 0 && <span className="ml-1.5 text-[12px] font-semibold text-[#0b7a46]">−{Math.round(desc * 100)}% plan</span>}
              </dt>
              <dd className={cn("text-deep tabular-nums", cobro === "CORTESIA" && "text-muted-foreground line-through")}>{clp(unitario * cantidad)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">IVA 19%</dt>
              <dd className="text-deep tabular-nums">{clp(iva)}</dd>
            </div>
            <div className="mt-1.5 flex items-baseline justify-between gap-3 border-t border-[#ece9f8] pt-2.5">
              <dt className="text-deep flex items-center gap-1.5 font-semibold">
                <Building2 className="text-primary size-4" />
                <span className="truncate">{nombreCorto(c.nombre)}</span>
              </dt>
              <dd className="text-deep text-[22px] font-bold">{clp(total)}</dd>
            </div>
          </dl>
        </div>

        <DialogFooter className="gap-2 px-6 pt-5 pb-6">
          <Button variant="outline" size="lg" className="h-11 rounded-xl" onClick={cerrar}>
            Cancelar
          </Button>
          <Button size="lg" className="h-11 rounded-xl px-5" disabled={!valida || enviando} onClick={confirmar}>
            {enviando && <Loader2 className="animate-spin" />}
            Recargar {n(cantidad)}
          </Button>
        </DialogFooter>
    </>
  );
}
