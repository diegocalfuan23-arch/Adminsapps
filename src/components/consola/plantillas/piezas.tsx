"use client";

import { useState } from "react";
import { ExternalLink, FileText, ImageIcon, List, Phone, Play, Reply, Copy, type LucideIcon } from "lucide-react";

import { Card, CardDescription } from "@/components/ui/card";
import type { BotonPlantilla, EncabezadoPlantilla } from "@/app/(panel)/facilapr/plantillas/acciones";
import { cn } from "@/lib/utils";
import { fechaCorta, n, ordenarBotones } from "./comun";

export function Cifra({ icon: Icon, titulo, valor, nota, tendencia, alerta }: { icon: LucideIcon; titulo: string; valor: string; nota?: string; tendencia?: string; alerta?: boolean }) {
  return (
    <Card variant="tile">
      <CardDescription className="flex items-center gap-2 text-[13px]">
        <Icon className={cn("size-4", alerta ? "text-[#c8102e]" : "text-primary")} />
        {titulo}
      </CardDescription>
      <p className="mt-1.5 flex items-baseline gap-2 text-[26px] leading-tight font-bold text-deep">
        {valor}
        {tendencia && (
          <span title={nota} className={cn("text-[12.5px] font-semibold", tendencia.startsWith("-") ? "text-[#b3122e]" : "text-[#0b7a46]")}>
            {tendencia}
          </span>
        )}
      </p>
    </Card>
  );
}

export function Mini({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <Card variant="tile" className="py-3">
      <CardDescription className="text-[12px]">{titulo}</CardDescription>
      <p className="text-[20px] font-bold text-deep">{valor}</p>
    </Card>
  );
}

export function Seccion({ titulo, opcional, extra, children }: { titulo: string; opcional?: boolean; extra?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="grid gap-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-[14px] font-bold text-deep">
          {titulo}
          {opcional && <span className="ml-1.5 text-[12px] font-normal text-muted-foreground">opcional</span>}
        </h3>
        {extra}
      </div>
      {children}
    </section>
  );
}

export function Contador({ valor, max, children }: { valor: string; max: number; children: React.ReactNode }) {
  return (
    <div className="grid gap-1">
      {children}
      <span className={cn("text-right text-[11.5px] tabular-nums", valor.length >= max ? "text-[#8a5a00]" : "text-muted-foreground")}>
        {n(valor.length)} / {n(max)}
      </span>
    </div>
  );
}

/** Barras chicas de los últimos días de una plantilla. */
export function Sparkline({ datos }: { datos: number[] }) {
  const max = Math.max(...datos, 1);
  const vacio = datos.every((v) => v === 0);
  return (
    <span className="flex h-7 w-[112px] items-end gap-px" aria-hidden>
      {vacio ? (
        <span className="h-px w-full bg-[#e7e3f6]" />
      ) : (
        datos.map((v, i) => <span key={i} className={cn("flex-1 rounded-t-[2px]", v ? "bg-primary/80" : "bg-[#ebe8f7]")} style={{ height: v ? `max(2px, ${(v / max) * 100}%)` : 2 }} />)
      )}
    </span>
  );
}

/** Barras diarias con un solo color, eje Y discreto y detalle al pasar el mouse. `top(k)`: las plantillas que más salieron ese día. */
export function BarrasDia({ dias, datos, top }: { dias: string[]; datos: number[]; top: (k: number) => { nombre: string; v: number }[] }) {
  const [act, setAct] = useState<number | null>(null);
  const max = Math.max(...datos, 1);
  const paso = max > 400 ? 200 : max > 200 ? 100 : max > 80 ? 50 : max > 20 ? 20 : 5;
  const tope = Math.ceil(max / paso) * paso;
  const ticks = [0, tope / 2, tope];
  const etiquetas = datos.length > 10 ? [0, 7, 14, 21, datos.length - 1].filter((i) => i < datos.length) : datos.map((_, k) => k);
  const detalle = act === null ? null : top(act);

  return (
    <div className="select-none">
      <div className="relative mt-2 ml-10 h-[250px]">
        {ticks.map((t) => (
          <div key={t} className="absolute inset-x-0 flex items-center" style={{ bottom: `${(t / tope) * 100}%` }}>
            <span className="absolute -left-10 w-8 translate-y-1/2 text-right text-[11px] text-muted-foreground tabular-nums">{n(t)}</span>
            <span className={cn("h-px w-full", t === 0 ? "bg-[#d9d4ee]" : "bg-[repeating-linear-gradient(90deg,#e7e3f6_0_4px,transparent_4px_8px)]")} />
          </div>
        ))}
        <div className="absolute inset-0 flex items-end gap-[2px]">
          {datos.map((v, i) => (
            <button
              key={i}
              type="button"
              aria-label={`${fechaCorta(dias[i])}: ${n(v)} envíos`}
              onMouseEnter={() => setAct(i)}
              onMouseLeave={() => setAct(null)}
              onFocus={() => setAct(i)}
              onBlur={() => setAct(null)}
              className="group relative flex h-full flex-1 cursor-default items-end rounded-md outline-none focus-visible:bg-[#3607f3]/5"
            >
              <span
                className={cn("w-full rounded-t-[4px] transition-colors", act === null || act === i ? "bg-primary" : "bg-[#cfc6fb]")}
                style={{ height: v ? `max(3px, ${(v / tope) * 100}%)` : 0 }}
              />
            </button>
          ))}
        </div>
        {act !== null && (
          <div
            className={cn(
              "pointer-events-none absolute top-0 z-10 min-w-[200px] rounded-xl border border-[#e4def9] bg-white px-3 py-2.5 shadow-[0_12px_28px_-12px_rgb(29_15_134/0.35)]",
              act / datos.length > 0.6 ? "-translate-x-[calc(100%+8px)]" : "translate-x-[8px]",
            )}
            style={{ left: `${((act + 0.5) / datos.length) * 100}%` }}
          >
            <p className="text-[11.5px] text-muted-foreground">
              {fechaCorta(dias[act])}
              {act === datos.length - 1 && " · hoy, hasta ahora"}
            </p>
            <p className="text-[15px] font-bold text-deep tabular-nums">{n(datos[act])} envíos</p>
            {detalle && detalle.length > 0 && (
              <ul className="mt-1.5 grid gap-0.5 border-t border-[#f0eef8] pt-1.5">
                {detalle.map((x) => (
                  <li key={x.nombre} className="flex justify-between gap-4 text-[12px]">
                    <span className="truncate font-mono text-muted-foreground">{x.nombre}</span>
                    <span className="font-semibold text-deep tabular-nums">{n(x.v)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
      <div className="relative mt-2 ml-10 h-4">
        {etiquetas.map((i) => (
          <span key={i} className="absolute -translate-x-1/2 text-[11.5px] whitespace-nowrap text-muted-foreground" style={{ left: `${((i + 0.5) / datos.length) * 100}%` }}>
            {i === datos.length - 1 ? "Hoy" : fechaCorta(dias[i])}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Los íconos chicos que avisan que una plantilla trae encabezado con archivo o botones. */
export function Componentes({ encabezado, botones }: { encabezado: EncabezadoPlantilla; botones: BotonPlantilla[] }) {
  const e = encabezado.tipo;
  const Media = e === "imagen" ? ImageIcon : e === "video" ? Play : e === "documento" ? FileText : null;
  const nb = botones.length;
  if (!Media && !nb) return null;
  return (
    <span className="flex flex-none items-center gap-1 text-[#8a85a8]">
      {Media && (
        <span title={`Encabezado: ${e}`} className="grid size-5 place-items-center rounded-md bg-[#f3f1fa]">
          <Media className="size-3" />
        </span>
      )}
      {nb > 0 && (
        <span title={`${nb} botones`} className="flex h-5 items-center gap-0.5 rounded-md bg-[#f3f1fa] px-1.5 text-[11px] font-semibold">
          <ExternalLink className="size-3" />
          {nb}
        </span>
      )}
    </span>
  );
}

export const ICONO_BOTON = { respuesta: Reply, enlace: ExternalLink, llamar: Phone, copiar: Copy } as const;
export const NOMBRE_BOTON = { respuesta: "Respuesta rápida", enlace: "Enlace", llamar: "Llamar", copiar: "Copiar código" } as const;
const textoBoton = (b: BotonPlantilla) => (b.tipo === "copiar" ? "Copiar código" : b.texto || NOMBRE_BOTON[b.tipo]);

/** El mensaje como lo ve el socio en WhatsApp. */
export function VistaPrevia({ cuerpo, ejemplos, encabezado = { tipo: "ninguno" }, pie, botones = [] }: { cuerpo: string; ejemplos: string[]; encabezado?: EncabezadoPlantilla; pie?: string | null; botones?: BotonPlantilla[] }) {
  const partes = cuerpo.split(/(\{\{\d+\}\})/g);
  const lista = ordenarBotones(botones);
  const visibles = lista.length > 3 ? lista.slice(0, 2) : lista;
  return (
    <div className="rounded-2xl bg-[#efeae2] p-4">
      <div className="max-w-[92%] overflow-hidden rounded-[6px_18px_18px_18px] bg-white text-[14px] leading-relaxed text-[#1f1d33] shadow-[0_1px_1px_rgb(0_0_0/0.08)]">
        {encabezado.tipo === "imagen" || encabezado.tipo === "video" ? (
          <div className="p-1 pb-0">
            <div className="relative grid aspect-[1.91/1] place-items-center overflow-hidden rounded-[14px] bg-[linear-gradient(135deg,#e9e4ff,#d8f5e9)] text-[#5f5a85]">
              {encabezado.tipo === "video" ? (
                <span className="grid size-12 place-items-center rounded-full bg-black/40 text-white">
                  <Play className="size-5 fill-current" />
                </span>
              ) : (
                <span className="flex flex-col items-center gap-1 text-[12px]">
                  <ImageIcon className="size-7" />
                  Imagen
                </span>
              )}
            </div>
          </div>
        ) : encabezado.tipo === "documento" ? (
          <div className="p-1 pb-0">
            <div className="flex items-center gap-3 rounded-[14px] bg-[#f5f3fb] px-3 py-2.5">
              <span className="grid h-10 w-8 place-items-center rounded-md bg-[#c8102e] text-[10px] font-bold text-white">PDF</span>
              <b className="text-[13px]">Documento</b>
            </div>
          </div>
        ) : null}
        <div className="px-4 pt-3 pb-2 whitespace-pre-wrap">
          {encabezado.tipo === "texto" && encabezado.texto && <b className="mb-1 block text-[15px]">{encabezado.texto}</b>}
          {partes.map((p, i) => {
            const m = p.match(/^\{\{(\d+)\}\}$/);
            if (!m) return <span key={i}>{p}</span>;
            const v = ejemplos[Number(m[1]) - 1];
            return (
              <span key={i} className={cn("rounded px-0.5 font-semibold", v ? "bg-[#f1effe] text-primary" : "bg-[#fff1d6] text-[#8a5a00]")}>
                {v || `{{${m[1]}}}`}
              </span>
            );
          })}
          {pie && <span className="mt-1.5 block text-[12.5px] text-[#8a8aa0]">{pie}</span>}
        </div>
        {visibles.map((b, i) => {
          const Icon = ICONO_BOTON[b.tipo];
          return (
            <div key={i} className="flex items-center justify-center gap-2 border-t border-[#eceaf2] py-2.5 text-[14px] font-medium text-[#0a7cff]">
              <Icon className="size-4" />
              {textoBoton(b)}
            </div>
          );
        })}
        {lista.length > 3 && (
          <div className="flex items-center justify-center gap-2 border-t border-[#eceaf2] py-2.5 text-[14px] font-medium text-[#0a7cff]">
            <List className="size-4" />
            Ver todas las opciones
          </div>
        )}
      </div>
    </div>
  );
}
