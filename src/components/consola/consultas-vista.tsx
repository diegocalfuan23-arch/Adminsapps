"use client";

import { useMemo, useState, useTransition, type ComponentType } from "react";
import { useRouter } from "next/navigation";
import { Archive, ArrowLeft, Check, Copy, Globe, Loader2, Mail, MessageCircle, Phone, RotateCcw, Search, Send, Users } from "lucide-react";
import { gestionarConsulta } from "@/app/(panel)/consultas/acciones";
import { CrearComite } from "@/components/crear-comite";
import type { ConsultaFacilagua } from "@/lib/metricas";
import { cn } from "@/lib/utils";

/* ───────── Tipos y formatos ───────── */

type Estado = ConsultaFacilagua["estado"];
type Tab = Estado | "TODAS";
export type PlanCatalogo = { clave: "BASICO" | "ESTANDAR" | "PREMIUM"; nombre: string; uf: number | null; desde: number | null; limiteSocios: number | null };
type Evento = { fecha: string; cuando: number | null; t: string; texto?: string };

const ZONA = "America/Santiago";
const DIA_MES = new Intl.DateTimeFormat("es-CL", { timeZone: ZONA, day: "2-digit", month: "short" });
const HORA = new Intl.DateTimeFormat("es-CL", { timeZone: ZONA, hour: "2-digit", minute: "2-digit", hour12: false });
const CLAVE_DIA = new Intl.DateTimeFormat("en-CA", { timeZone: ZONA });
const ufTexto = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 2 });

const sinPunto = (s: string) => s.replace(".", "");
const fechaLarga = (d: Date) => `${sinPunto(DIA_MES.format(d))}, ${HORA.format(d)}`;

/** «Hace 20 min», «Hoy, 09:12», «Ayer» o «07 oct». */
function hace(d: Date, ahora: number) {
  const min = Math.round((ahora - d.getTime()) / 60_000);
  if (min < 60) return `Hace ${Math.max(min, 1)} min`;
  const dia = CLAVE_DIA.format(d);
  if (dia === CLAVE_DIA.format(ahora)) return `Hoy, ${HORA.format(d)}`;
  if (dia === CLAVE_DIA.format(ahora - 86_400_000)) return "Ayer";
  return sinPunto(DIA_MES.format(d));
}

const EST: Record<Estado, { t: string; chip: string }> = {
  NUEVA: { t: "Nueva", chip: "bg-[#EEEAFF] text-[#3A0CE3]" },
  RESPONDIDA: { t: "Respondida", chip: "bg-emerald-50 text-emerald-700" },
  DESCARTADA: { t: "Descartada", chip: "bg-[#F3F2F8] text-[#8D89A6]" },
};

const ES_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const inic = (n: string) =>
  n
    .trim()
    .split(/\s+/)
    .map((x) => x[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
const primer = (n: string) => n.trim().split(/\s+/)[0];

/**
 * Cuántos socios tiene. El campo del formulario de facilapr.cl pregunta «¿Cuántos socios tienen?», así que un número
 * al comienzo ya es la respuesta («50», «150 aprox.»); si no, se busca «85 socios», «310 arranques»… en el texto.
 */
function sociosDe(c: ConsultaFacilagua) {
  const m =
    (c.mensaje ?? "").match(/^\s*(?:unos?\s+|aprox\.?\s+|cerca de\s+)?(\d[\d.]{0,6})(?!\s*[\d/:-])/i) ??
    `${c.apr} ${c.mensaje ?? ""}`.match(/(\d[\d.]{0,6})\s*(socios|arranques|usuarios|familias|medidores|viviendas|casas)/i);
  const n = m ? Number(m[1].replace(/\./g, "")) : NaN;
  return Number.isFinite(n) && n > 0 ? n : null;
}

function planPara(socios: number | null, planes: PlanCatalogo[]) {
  if (socios === null || !planes.length) return null;
  const orden = [...planes].sort((a, b) => (a.limiteSocios ?? Infinity) - (b.limiteSocios ?? Infinity));
  const p = orden.find((x) => x.limiteSocios === null || socios <= x.limiteSocios) ?? orden.at(-1)!;
  return { clave: p.clave, nombre: p.nombre, precio: p.uf !== null ? `${ufTexto.format(p.uf)} UF` : `desde ${ufTexto.format(p.desde ?? 0)} UF` };
}

/** Las notas que deja Facilapr («[03-12-2026 16:20] Respondida por correo: «…»») como eventos de la conversación. */
function historial(notas: string | null): Evento[] {
  if (!notas) return [];
  return notas
    // Una respuesta por correo puede traer saltos de línea: cada evento empieza con su fecha entre corchetes.
    .split(/\n(?=\[\d{2}-\d{2}-\d{4})/)
    .map((linea): Evento | null => {
      const m = linea.match(/^\[(\d{2})-(\d{2})-(\d{4})(?:,?\s+(\d{2}):(\d{2}))?\]\s*([\s\S]*)$/);
      if (!m) return null;
      const [, dd, mm, aaaa, hh, mi, resto] = m;
      // Hora de Chile; las notas antiguas solo traen el día.
      const cuando = Date.parse(`${aaaa}-${mm}-${dd}T${hh ?? "12"}:${mi ?? "00"}:00-03:00`);
      const fecha = hh ? fechaLarga(new Date(cuando)) : sinPunto(DIA_MES.format(new Date(cuando)));
      const correo = resto.match(/^Respondida por correo:\s*«([\s\S]*)»$/);
      if (correo) return { fecha, cuando, t: "Respondida por correo", texto: correo[1] };
      if (resto.startsWith("Marcada como respondida")) return { fecha, cuando, t: "Marcada como respondida por otro medio" };
      if (resto.startsWith("Descartada")) return { fecha, cuando, t: "Descartada", texto: resto.replace(/^Descartada\.?\s*/, "") || undefined };
      if (resto.startsWith("Reabierta")) return { fecha, cuando, t: "Reabierta" };
      return { fecha, cuando, t: resto };
    })
    .filter((e): e is Evento => e !== null);
}

function plantilla(c: ConsultaFacilagua, socios: number | null, plan: ReturnType<typeof planPara>) {
  return `Hola ${primer(c.nombre)}, gracias por escribirnos en facilapr.cl.\n\n${
    plan ? `Con ${socios} socios, su comité queda en el plan ${plan.nombre}: ${plan.precio} al mes + IVA, con 10 días de prueba gratis.` : "¿Cuántos socios tiene su comité? Con eso le indico el plan que le corresponde."
  }\n\n¿Le acomoda una videollamada de 20 minutos esta semana?\n\nSaludos,\nDiego\nFacilapr`;
}

const card = "rounded-[28px] bg-white shadow-[0_1px_2px_rgba(20,16,50,0.04),0_10px_30px_-12px_rgba(20,16,50,0.10)]";

/* ───────── Detalle ───────── */

function Detalle({
  c,
  planes,
  urlLogin,
  aviso,
  onCerrar,
}: {
  c: ConsultaFacilagua;
  planes: PlanCatalogo[];
  urlLogin: string | null;
  aviso: (t: string) => void;
  onCerrar?: () => void;
}) {
  const router = useRouter();
  const socios = sociosDe(c);
  const p = planPara(socios, planes);
  const [txt, setTxt] = useState(() => plantilla(c, socios, p));
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const [enCurso, setEnCurso] = useState<string | null>(null);
  const abierta = c.estado === "NUEVA";
  const correo = ES_CORREO.test(c.contacto.trim()) ? c.contacto.trim() : null;
  const eventos = historial(c.notas);
  const recibida = fechaLarga(c.createdAt);

  function hacer(clave: string, pedido: Parameters<typeof gestionarConsulta>[0], texto: string) {
    setError(null);
    setEnCurso(clave);
    iniciar(async () => {
      const r = await gestionarConsulta(pedido);
      setEnCurso(null);
      if ("error" in r) return setError(r.error);
      aviso(texto);
      router.refresh();
    });
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(c.contacto.trim());
      aviso(correo ? "Correo copiado" : "Contacto copiado");
    } catch {
      // Sin permiso para el portapapeles: el dato queda a la vista.
    }
  }

  const datos: [ComponentType<{ className?: string }>, string, string][] = [
    [Users, "Socios", socios ? String(socios) : "No indicó"],
    [Check, "Plan sugerido", p ? p.nombre : "—"],
    [Globe, "Origen", c.origen ?? "directo"],
    [MessageCircle, "Recibida", recibida],
  ];

  return (
    <div className="flex h-full flex-col">
      {/* encabezado */}
      <div className="flex items-start gap-3.5 border-b border-[#F0EEF8] px-5 py-5 sm:px-7">
        {onCerrar && (
          <button onClick={onCerrar} aria-label="Volver" className="-ml-2 grid size-9 shrink-0 place-items-center rounded-xl text-[#5E5A78] hover:bg-[#F3F2F8]">
            <ArrowLeft className="size-4" />
          </button>
        )}
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#EEEAFF] to-[#DCD5FF] text-[13px] font-bold text-[#3A0CE3]">{inic(c.nombre)}</span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-[18px] font-semibold tracking-tight">{c.nombre}</h2>
            <span className={cn("rounded-md px-2 py-0.5 text-[12px] font-semibold", EST[c.estado].chip)}>{EST[c.estado].t}</span>
          </div>
          <p className="mt-0.5 truncate text-[13.5px] text-[#6E6A86]">{c.apr}</p>
        </div>
        {c.estado !== "NUEVA" ? (
          <button
            disabled={pendiente}
            onClick={() => hacer("reabrir", { accion: "reabrir", consultaId: c.id }, "Consulta reabierta")}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[#E7E5F0] px-3 text-[13px] font-semibold hover:bg-[#F7F6FB] disabled:opacity-60"
          >
            {enCurso === "reabrir" ? <Loader2 className="size-3.5 animate-spin" /> : <RotateCcw className="size-3.5" />}
            <span className="hidden sm:inline">Reabrir</span>
          </button>
        ) : (
          <button
            disabled={pendiente}
            onClick={() => hacer("descartar", { accion: "descartar", consultaId: c.id }, "Consulta descartada")}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[#E7E5F0] px-3 text-[13px] font-semibold text-[#5E5A78] hover:bg-[#F7F6FB] disabled:opacity-60"
          >
            {enCurso === "descartar" ? <Loader2 className="size-3.5 animate-spin" /> : <Archive className="size-3.5" />}
            <span className="hidden sm:inline">Descartar</span>
          </button>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {/* datos clave */}
        <div className="grid grid-cols-2 border-b border-[#F0EEF8] lg:grid-cols-4">
          {datos.map(([Icon, t, v], i) => (
            <div key={t} className={cn("min-w-0 px-5 py-4 sm:px-7", i % 2 && "border-l border-[#F0EEF8]", i >= 2 && "border-t border-[#F0EEF8] lg:border-t-0 lg:border-l")}>
              <p className="flex items-center gap-1.5 text-[12px] text-[#8D89A6]">
                <Icon className="size-3.5" />
                {t}
              </p>
              <p className={cn("mt-1 truncate text-[15px] font-semibold", t === "Plan sugerido" && p && "text-[#3A0CE3]")}>
                {v}
                {t === "Plan sugerido" && p && <span className="ml-1.5 text-[12.5px] font-medium text-[#8D89A6]">{p.precio}</span>}
              </p>
            </div>
          ))}
        </div>

        {/* contacto */}
        <div className="flex flex-wrap gap-2 border-b border-[#F0EEF8] px-5 py-4 sm:px-7">
          <button onClick={copiar} className="inline-flex h-9 max-w-full items-center gap-2 rounded-xl bg-[#F6F5FA] px-3 text-[13px] hover:bg-[#EFEDF6]">
            <Mail className="size-3.5 shrink-0 text-[#8D89A6]" />
            <span className="truncate">{c.contacto}</span>
            <Copy className="size-3.5 shrink-0 text-[#A9A6B8]" />
          </button>
          {c.telefono && (
            <a
              href={`https://wa.me/${c.telefono.replace(/\D/g, "")}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center gap-2 rounded-xl bg-[#E9F8EF] px-3 text-[13px] font-medium text-[#128C4B] hover:bg-[#DDF4E6]"
            >
              <Phone className="size-3.5" />
              {c.telefono}
            </a>
          )}
        </div>

        {/* conversación */}
        <div className="space-y-5 px-5 py-6 sm:px-7">
          <div>
            <p className="text-[12px] text-[#8D89A6]">
              {c.nombre} escribió · {recibida}
            </p>
            <div className="mt-2 rounded-2xl rounded-tl-md bg-[#F6F5FA] px-4 py-3.5 text-[15px] leading-relaxed whitespace-pre-line text-[#2B2745]">{c.mensaje || "Sin mensaje."}</div>
          </div>
          {eventos.map((h, k) => (
            <div key={k} className="flex flex-col items-end">
              <p className="flex items-center gap-1.5 text-[12px] text-[#8D89A6]">
                <span className={cn("size-1.5 rounded-full", h.t.startsWith("Descart") ? "bg-[#C9C6D8]" : h.t === "Reabierta" ? "bg-[#3A0CE3]" : "bg-emerald-500")} />
                {h.t} · {h.fecha}
              </p>
              {h.texto && <div className="mt-2 max-w-[92%] rounded-2xl rounded-tr-md bg-[#EEEAFF] px-4 py-3.5 text-[14.5px] leading-relaxed whitespace-pre-line text-[#2B2745]">{h.texto}</div>}
            </div>
          ))}
        </div>
      </div>

      {error && <p className="border-t border-red-100 bg-red-50 px-5 py-3 text-[13px] text-red-700 sm:px-7">{error}</p>}

      {/* respuesta */}
      {abierta && (
        <div className="border-t border-[#F0EEF8] bg-[#FBFBFD] px-5 py-4 sm:px-7">
          {correo && (
            <div className="rounded-2xl border border-[#E7E5F0] bg-white focus-within:border-[#B9ACFF] focus-within:ring-4 focus-within:ring-[#3A0CE3]/10">
              <div className="flex items-center justify-between border-b border-[#F0EEF8] px-4 py-2 text-[12.5px] text-[#8D89A6]">
                <span className="truncate">Para: {correo}</span>
                <button onClick={() => setTxt(plantilla(c, socios, p))} className="shrink-0 font-medium text-[#3A0CE3]">
                  Usar plantilla
                </button>
              </div>
              <textarea value={txt} onChange={(e) => setTxt(e.target.value)} rows={5} className="block w-full resize-none bg-transparent px-4 py-3 text-[14px] leading-relaxed outline-none" />
            </div>
          )}
          <div className={cn("flex flex-wrap items-center justify-end gap-2", correo && "mt-3")}>
            <button
              disabled={pendiente}
              onClick={() => hacer("marcar", { accion: "marcar", consultaId: c.id }, "Marcada como respondida")}
              className="inline-flex h-10 items-center gap-2 rounded-xl px-3.5 text-[13.5px] font-semibold text-[#5E5A78] hover:bg-[#F3F2F8] disabled:opacity-60"
            >
              {enCurso === "marcar" && <Loader2 className="size-4 animate-spin" />}
              Respondí por otro medio
            </button>
            {correo && (
              <button
                disabled={pendiente || txt.trim().length < 10}
                onClick={() => hacer("responder", { accion: "responder", consultaId: c.id, asunto: "Sobre tu consulta en Facilapr", mensaje: txt }, `Correo enviado a ${primer(c.nombre)}`)}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#3A0CE3] px-4 text-[13.5px] font-semibold text-white hover:bg-[#3209C9] disabled:opacity-60"
              >
                {enCurso === "responder" ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                Enviar respuesta
              </button>
            )}
          </div>
        </div>
      )}
      {c.estado === "RESPONDIDA" && socios && !c.esComite && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F0EEF8] bg-[#FBFBFD] px-5 py-4 sm:px-7">
          <p className="text-[13.5px] text-[#6E6A86]">¿Decidieron contratar?</p>
          <CrearComite
            urlLogin={urlLogin}
            conTexto
            texto="Crear comité"
            claseBoton="inline-flex h-10 items-center gap-2 rounded-xl bg-[#110C2E] px-4 text-[13.5px] font-semibold text-white hover:bg-[#241C55]"
            inicial={{ nombre: c.apr, responsable: c.nombre, email: correo ?? "", plan: p?.clave }}
          />
        </div>
      )}
    </div>
  );
}

/* ───────── Vista ───────── */

export function ConsultasVista({ consultas, planes, urlLogin, ahora }: { consultas: ConsultaFacilagua[]; planes: PlanCatalogo[]; urlLogin: string | null; ahora: number }) {
  const [tab, setTab] = useState<Tab>("NUEVA");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<string | null>(null);
  const [movil, setMovil] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  function aviso(t: string) {
    setToast(t);
    setTimeout(() => setToast((x) => (x === t ? null : x)), 2500);
  }

  const n = (e: Estado) => consultas.filter((c) => c.estado === e).length;
  const lista = useMemo(() => {
    const b = q.trim().toLowerCase();
    return consultas.filter((c) => (tab === "TODAS" || c.estado === tab) && `${c.nombre} ${c.apr} ${c.contacto} ${c.mensaje ?? ""}`.toLowerCase().includes(b));
  }, [consultas, tab, q]);
  const actual = consultas.find((c) => c.id === sel) ?? lista[0];

  // Tiempo hasta la primera respuesta, de las consultas que ya se respondieron.
  const promedio = useMemo(() => {
    const tiempos = consultas
      .map((c) => historial(c.notas).find((e) => e.t.startsWith("Respondida") || e.t.startsWith("Marcada"))?.cuando ?? null)
      .map((cuando, i) => (cuando === null ? null : cuando - consultas[i].createdAt.getTime()))
      .filter((d): d is number => d !== null && d >= 0);
    if (!tiempos.length) return "—";
    const min = tiempos.reduce((s, d) => s + d, 0) / tiempos.length / 60_000;
    return min < 60 ? `${Math.max(1, Math.round(min))} min` : min < 48 * 60 ? `${Math.round(min / 60)} h` : `${Math.round(min / 1440)} d`;
  }, [consultas]);

  function abrir(id: string) {
    setSel(id);
    if (window.innerWidth < 1024) setMovil(true);
  }

  const detalle = (onCerrar?: () => void) =>
    actual ? <Detalle key={actual.id + actual.estado} c={actual} planes={planes} urlLogin={urlLogin} aviso={aviso} onCerrar={onCerrar} /> : null;

  return (
    <div>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold tracking-[-0.025em] sm:text-[32px]">Consultas</h1>
          <p className="mt-1 text-[15px] text-[#6E6A86]">Mensajes del formulario de contacto de facilapr.cl</p>
        </div>
        <div className="flex gap-6 text-[13px] text-[#8D89A6]">
          <p>
            <span className="block text-[22px] font-semibold text-[#16132B] tabular-nums">{n("NUEVA")}</span>sin responder
          </p>
          <p>
            <span className="block text-[22px] font-semibold text-[#16132B] tabular-nums">{promedio}</span>respuesta promedio
          </p>
          <p>
            <span className="block text-[22px] font-semibold text-[#16132B] tabular-nums">{consultas.filter((c) => c.esComite).length}</span>pasó a comité
          </p>
        </div>
      </header>

      <div className={cn(card, "mt-6 grid overflow-hidden lg:h-[calc(100vh-190px)] lg:min-h-[620px] lg:grid-cols-[400px_1fr]")}>
        {/* lista */}
        <div className="flex min-h-0 min-w-0 flex-col border-[#F0EEF8] lg:border-r">
          <div className="space-y-3 border-b border-[#F0EEF8] p-4">
            <div className="relative">
              <Search className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#A9A6B8]" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Buscar por nombre, comité o correo"
                className="h-10 w-full rounded-xl bg-[#F6F5FA] pr-3 pl-10 text-[14px] outline-none focus:ring-2 focus:ring-[#3A0CE3]/15"
              />
            </div>
            <div className="flex gap-1 overflow-x-auto [scrollbar-width:none]">
              {(
                [
                  ["NUEVA", "Nuevas"],
                  ["RESPONDIDA", "Respondidas"],
                  ["DESCARTADA", "Descartadas"],
                  ["TODAS", "Todas"],
                ] as [Tab, string][]
              ).map(([k, t]) => (
                <button
                  key={k}
                  onClick={() => {
                    setTab(k);
                    setSel(null);
                  }}
                  className={cn(
                    "inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-2.5 text-[13px] font-medium transition",
                    tab === k ? "bg-[#110C2E] text-white" : "text-[#5E5A78] hover:bg-[#F3F2F8]"
                  )}
                >
                  {t}
                  {k !== "TODAS" && <span className={cn("tabular-nums", tab === k ? "text-white/60" : "text-[#A9A6B8]")}>{n(k)}</span>}
                </button>
              ))}
            </div>
          </div>
          <ul className="min-h-0 flex-1 overflow-y-auto">
            {lista.map((c) => {
              const on = actual?.id === c.id;
              const socios = sociosDe(c);
              return (
                <li key={c.id}>
                  <button
                    onClick={() => abrir(c.id)}
                    className={cn("relative flex w-full gap-3 border-b border-[#F4F3F9] px-4 py-4 text-left transition", on ? "bg-[#F6F4FF]" : "hover:bg-[#FAFAFD]")}
                  >
                    {on && <span className="absolute inset-y-3 left-0 hidden w-[3px] rounded-r bg-[#3A0CE3] lg:block" />}
                    <span className="relative grid size-10 shrink-0 place-items-center rounded-xl bg-[#F1EEFF] text-[12.5px] font-bold text-[#3A0CE3]">
                      {inic(c.nombre)}
                      {c.estado === "NUEVA" && <span className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full border-2 border-white bg-[#3A0CE3]" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className={cn("truncate text-[14.5px]", c.estado === "NUEVA" ? "font-semibold" : "font-medium")}>{c.nombre}</span>
                        <span className="shrink-0 text-[12px] text-[#A9A6B8]">{hace(c.createdAt, ahora)}</span>
                      </span>
                      <span className="block truncate text-[12.5px] text-[#8D89A6]">
                        {c.apr}
                        {socios ? ` · ${socios} socios` : ""}
                      </span>
                      {c.mensaje && <span className="mt-1 line-clamp-2 block text-[13px] leading-snug text-[#5E5A78]">{c.mensaje}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
            {!lista.length && <li className="px-6 py-16 text-center text-[14px] text-[#8D89A6]">{tab === "NUEVA" ? "Todo respondido. No hay consultas nuevas." : "No hay consultas aquí."}</li>}
          </ul>
        </div>

        {/* detalle en PC */}
        <div className="hidden min-h-0 min-w-0 lg:block">{detalle() ?? <div className="grid h-full place-items-center text-[14px] text-[#8D89A6]">Selecciona una consulta</div>}</div>
      </div>

      {/* detalle en celular */}
      {movil && (
        <div role="dialog" aria-modal="true" aria-label="Consulta" className="fixed inset-0 z-50 bg-white lg:hidden">
          {detalle(() => setMovil(false))}
        </div>
      )}

      {toast && (
        <div role="status" className="fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 rounded-xl bg-[#110C2E] px-4 py-2.5 text-[13.5px] font-medium text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
