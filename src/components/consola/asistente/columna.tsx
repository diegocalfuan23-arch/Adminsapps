"use client";

import { Check, Clock, FileText, Globe, Lightbulb, ListChecks, MessageCircle, MessageSquare, UserRound, Zap, type LucideIcon } from "lucide-react";
import { CARTA, lineas } from "@/components/consola/asistente/piezas";
import type { Actividad, ComiteAsistente, Panorama } from "@/lib/asistente-comun";
import { cn } from "@/lib/utils";

type Estado = "revisar" | "propias" | "ninguna";

const ESTADO: Record<Estado, { punto: string; texto: string }> = {
  revisar: { punto: "bg-amber-400", texto: "Por revisar" },
  propias: { punto: "bg-emerald-500", texto: "Aprobadas" },
  ninguna: { punto: "bg-[#D9D6E4]", texto: "Solo generales" },
};
const ESTADOS = Object.keys(ESTADO) as Estado[];

const COLOR_TEMA = ["#3A0CE3", "#F43F5E", "#0EA5E9", "#F59E0B"];

const HECHO: Record<Actividad["tipo"], { icono: LucideIcon; tono: string }> = {
  resuelta: { icono: Check, tono: "bg-emerald-50 text-emerald-600" },
  derivada: { icono: UserRound, tono: "bg-amber-50 text-amber-600" },
  documento: { icono: FileText, tono: "bg-sky-50 text-sky-600" },
  indicaciones: { icono: ListChecks, tono: "bg-[#EEEAFF] text-[#3A0CE3]" },
};

const estadoDe = (c: ComiteAsistente): Estado => (c.propuesta !== null ? "revisar" : c.aprobadas ? "propias" : "ninguna");

function Titulo({ icono: Icono, texto, children }: { icono: LucideIcon; texto: string; children?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h2 className="flex items-center gap-2.5 text-[15px] font-semibold">
        <span className="grid size-8 place-items-center rounded-lg border border-[#ECEAF3]">
          <Icono className="size-4" aria-hidden />
        </span>
        {texto}
      </h2>
      {children}
    </div>
  );
}

/** La columna derecha: comités, canales, temas, actividad y la sugerencia. */
export function Columna({
  comites,
  datos,
  canales,
  actividad,
  periodo,
  cuando,
  onComite,
  onIndicaciones,
  onSugerencia,
}: {
  comites: ComiteAsistente[];
  datos: Panorama["periodos"]["hoy"];
  canales: Panorama["canales"];
  actividad: Actividad[];
  /** «Hoy», «7 días»… y cómo se dice dentro de una frase. */
  periodo: string;
  cuando: string;
  onComite: (c: ComiteAsistente) => void;
  onIndicaciones: () => void;
  onSugerencia: () => void;
}) {
  const cuantos = (e: Estado) => comites.filter((c) => estadoDe(c) === e).length;
  const filasCanal: [LucideIcon, string, number, number, string][] = [
    [MessageCircle, "WhatsApp", datos.actual.whatsapp, canales.conWhatsapp, "text-[#25D366] bg-emerald-50"],
    [Globe, "Portal web", datos.actual.atendidos - datos.actual.whatsapp, canales.conPortal, "text-[#3A0CE3] bg-[#EEEAFF]"],
  ];
  const faltan = canales.sinWhatsapp;

  return (
    <div className="grid grid-cols-1 content-start gap-4 md:grid-cols-2 xl:h-[calc(100vh-122px)] xl:min-h-[640px] xl:grid-cols-1 xl:overflow-y-auto xl:[scrollbar-width:none]">
      <section className={cn(CARTA, "p-5")}>
        <Titulo icono={ListChecks} texto="Instrucciones por comité" />
        <p className="mt-3 text-[12.5px] text-[#8D89A6]">
          <b className="font-semibold text-[#16132B]">
            {comites.length - cuantos("ninguna")} de {comites.length}
          </b>{" "}
          comités agregaron instrucciones propias
        </p>
        <div aria-hidden className="mt-2 flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-[#F0EEF8]">
          {ESTADOS.map((e) => (cuantos(e) ? <span key={e} className={ESTADO[e].punto} style={{ flex: cuantos(e) }} /> : null))}
        </div>
        <ul className="mt-3 max-h-[220px] space-y-0.5 overflow-y-auto [scrollbar-width:none]">
          {comites.map((c) => {
            const estado = estadoDe(c);
            const propias = lineas(c.propuesta ?? c.aprobadas);
            return (
              <li key={c.id}>
                <button type="button" onClick={() => onComite(c)} className="flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left hover:bg-[#FAF9FE]">
                  <span className={cn("size-[7px] shrink-0 rounded-full", ESTADO[estado].punto)} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium">{c.nombre}</span>
                    {propias[0] && <span className="block truncate text-[11.5px] text-[#A3A0B8]">{propias[0]}</span>}
                  </span>
                  {estado === "revisar" ? (
                    <span className="shrink-0 rounded-md bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold text-amber-700">Revisar</span>
                  ) : (
                    <span className="shrink-0 text-[12px] text-[#A3A0B8] tabular-nums">{propias.length || "—"}</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
        <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 border-t border-[#F0EEF8] pt-3 text-[11px] text-[#8D89A6]">
          {ESTADOS.map((e) => (
            <span key={e} className="inline-flex items-center gap-1">
              <span className={cn("size-1.5 rounded-full", ESTADO[e].punto)} />
              {ESTADO[e].texto}
            </span>
          ))}
        </div>
      </section>

      <section className={cn(CARTA, "p-5")}>
        <Titulo icono={Globe} texto="Canales">
          <span className="text-[12px] text-[#8D89A6]">{periodo}</span>
        </Titulo>
        <ul className="mt-3 space-y-2">
          {filasCanal.map(([Icono, nombre, socios, conectados, tono]) => (
            <li key={nombre} className="flex items-center gap-3 rounded-xl bg-[#F8F7FC] p-2.5">
              <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", tono)}>
                <Icono className="size-[18px]" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold">{nombre}</p>
                <p className="truncate text-[11.5px] text-[#8D89A6]">
                  {conectados} de {canales.comites} comités
                </p>
              </div>
              <div className="text-right">
                <p className="text-[13px] font-semibold tabular-nums">
                  {socios} {socios === 1 ? "socio" : "socios"}
                </p>
                <p className={cn("inline-flex items-center gap-1 text-[11px]", conectados ? "text-emerald-600" : "text-[#A3A0B8]")}>
                  <span className={cn("size-1.5 rounded-full", conectados ? "bg-emerald-500" : "bg-[#D9D6E4]")} />
                  {conectados ? "Activo" : "Sin conectar"}
                </p>
              </div>
            </li>
          ))}
        </ul>
        {faltan.length > 0 && (
          <p className="mt-3 text-[12px] text-[#8D89A6]">
            {faltan.length === 1 ? `${faltan[0]} aún no conecta WhatsApp.` : `${faltan.length} comités aún no conectan WhatsApp.`}
          </p>
        )}
      </section>

      <section className={cn(CARTA, "p-5")}>
        <Titulo icono={MessageSquare} texto="Lo que preguntan">
          <button type="button" onClick={onIndicaciones} className="text-[12px] text-[#8D89A6] hover:text-[#3A0CE3]">
            Indicaciones
          </button>
        </Titulo>
        <div className="mt-4 space-y-3">
          {datos.temas.length === 0 && <p className="text-[12.5px] text-[#A3A0B8]">Sin consultas en el período</p>}
          {datos.temas.map((t, i) => (
            <div key={t.tema}>
              <p className="text-[12.5px] text-[#5E5A78]">{t.tema}</p>
              <div className="mt-1.5 flex items-center gap-3">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#F0EEF8]">
                  <div className="h-full rounded-full" style={{ width: `${t.pct}%`, background: COLOR_TEMA[i] }} />
                </div>
                <span className="w-9 text-right text-[12px] text-[#5E5A78] tabular-nums">{t.pct}%</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className={cn(CARTA, "p-5")}>
        <Titulo icono={Clock} texto="Actividad">
          <span className="text-[12px] text-[#8D89A6]">Reciente</span>
        </Titulo>
        <ul className="mt-3 space-y-2">
          {actividad.length === 0 && <li className="text-[12.5px] text-[#A3A0B8]">Sin actividad</li>}
          {actividad.map((a) => {
            const { icono: Icono, tono } = HECHO[a.tipo];
            return (
              <li key={a.texto} className="flex items-center gap-3 rounded-xl bg-[#F8F7FC] p-2.5">
                <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", tono)}>
                  <Icono className="size-4" aria-hidden />
                </span>
                <div className="min-w-0">
                  <p title={a.texto} className="truncate text-[12.5px] font-medium">
                    {a.texto}
                  </p>
                  <p className="text-[11.5px] text-[#A3A0B8]">{a.hace}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {datos.repactar > 0 && (
        <section className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-white via-[#FBEFFF] to-[#FFD9C4] p-5 shadow-[0_8px_24px_-12px_rgba(20,16,50,0.15)]">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold">
            <Lightbulb className="size-4 text-amber-600" aria-hidden />
            Sugerencia
          </h2>
          <p className="mt-2 text-[13px] leading-relaxed text-[#5E5A78]">
            {datos.repactar === 1 ? "1 socio preguntó" : `${datos.repactar} socios preguntaron`} {cuando} por repactar su deuda. Con una indicación, el asistente podría orientarlos mejor.
          </p>
          <button type="button" onClick={onSugerencia} className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#16132B] px-4 text-[13px] font-semibold text-white">
            <Zap className="size-4" />
            Crear indicación
          </button>
        </section>
      )}
    </div>
  );
}
