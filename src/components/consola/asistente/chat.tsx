"use client";

import { useEffect, useRef, useState } from "react";
import { Maximize2, Mic, Minimize2, MessageSquare, Plus, Send, Sparkles, type LucideIcon } from "lucide-react";
import { CARTA, COLOR_CATEGORIA, Orbe } from "@/components/consola/asistente/piezas";
import type { Categoria } from "@/lib/asistente-comun";
import { cn } from "@/lib/utils";

export type Modo = "entrenar" | "probar";

export type Burbuja = {
  de: "yo" | "ia";
  texto: string;
  /** Las viñetas del resumen: color y frase. */
  puntos?: [string, string][];
  creada?: { texto: string; categoria: Categoria };
  nota?: string;
};

export type Boton = { icono: LucideIcon; texto: string; onClick: () => void; activo?: boolean };

type Dictado = {
  lang: string;
  onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onend: () => void;
  start: () => void;
  stop: () => void;
};

/** La tarjeta del chat: el interruptor de modo, la conversación, los atajos y la caja de texto. */
export function Chat({
  modo,
  onModo,
  burbujas,
  esperando,
  error,
  encabezado,
  atajos,
  herramientas,
  mensaje,
  onMensaje,
  onEnviar,
  onAdjuntar,
  aviso,
  tope,
  ejemplo,
}: {
  modo: Modo;
  onModo: (m: Modo) => void;
  burbujas: Burbuja[];
  esperando: boolean;
  error: string | null;
  /** Lo que va sobre la conversación (al probar: canal y comité). */
  encabezado?: React.ReactNode;
  atajos: Boton[];
  /** La barra flotante de la derecha. */
  herramientas: Boton[];
  mensaje: string;
  onMensaje: (t: string) => void;
  onEnviar: () => void;
  onAdjuntar: () => void;
  aviso: (t: string) => void;
  tope: number;
  ejemplo: string;
}) {
  const [completo, setCompleto] = useState(false);
  const [oyendo, setOyendo] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const dictado = useRef<Dictado>(null);
  const escrito = useRef(mensaje);

  useEffect(() => {
    escrito.current = mensaje;
  }, [mensaje]);

  useEffect(() => {
    caja.current?.scrollTo({ top: caja.current.scrollHeight });
  }, [burbujas, esperando, error, modo]);

  useEffect(() => {
    if (!completo) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) setCompleto(false);
    };
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, [completo]);

  function dictar() {
    if (oyendo) return dictado.current?.stop();
    const w = window as unknown as { SpeechRecognition?: new () => Dictado; webkitSpeechRecognition?: new () => Dictado };
    const Reconocedor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Reconocedor) return aviso("Este navegador no permite dictar");
    const r = new Reconocedor();
    r.lang = "es-CL";
    r.onresult = (e) => onMensaje(`${escrito.current.trimEnd()} ${e.results[0][0].transcript}`.trimStart().slice(0, tope));
    r.onend = () => setOyendo(false);
    dictado.current = r;
    r.start();
    setOyendo(true);
  }

  return (
    <section
      className={cn(
        CARTA,
        "flex flex-col overflow-hidden",
        // El alto mínimo deja entera la columna de la derecha.
        completo ? "fixed inset-0 z-40 rounded-none" : "relative lg:min-h-[584px] xl:h-[calc(100vh-288px)]"
      )}
    >
      <div aria-hidden className="pointer-events-none absolute -top-10 -right-10 size-72 rounded-full bg-[radial-gradient(circle,#E3DCFF_0%,transparent_70%)]" />

      <div className="relative flex items-center justify-center px-5 pt-4">
        <div className="flex rounded-full border border-[#ECEAF3] bg-white p-1 text-[12.5px] font-semibold shadow-sm">
          {(["entrenar", "probar"] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={modo === m}
              onClick={() => onModo(m)}
              className={cn("inline-flex h-7 items-center gap-1.5 rounded-full px-3 transition", modo === m ? "bg-[#16132B] text-white" : "text-[#6E6A86] hover:text-[#16132B]")}
            >
              {m === "entrenar" ? <Sparkles className="size-3.5" /> : <MessageSquare className="size-3.5" />}
              {m === "entrenar" ? "Entrenar" : "Probar como socio"}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setCompleto(!completo)}
          aria-label={completo ? "Salir de pantalla completa" : "Pantalla completa"}
          className="absolute top-4 right-4 grid size-8 place-items-center rounded-lg text-[#A3A0B8] hover:bg-[#F3F2F8] hover:text-[#16132B] max-sm:hidden"
        >
          {completo ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
        </button>
      </div>

      <div className="relative flex min-h-0 flex-1">
        <div ref={caja} aria-live="polite" className={cn("min-h-[340px] flex-1 space-y-5 overflow-y-auto p-5 [scrollbar-width:none] sm:px-7 lg:pr-[220px] xl:min-h-0", !completo && "max-xl:max-h-[480px]")}>
          {encabezado}
          {!burbujas.length && <p className="pt-10 text-center text-[13px] text-[#A3A0B8]">Escribe como si fueras un socio.</p>}
          {burbujas.map((b, i) =>
            b.de === "yo" ? (
              <p key={i} className="ml-auto w-fit max-w-[70%] rounded-2xl border border-[#ECEAF3] bg-[#F7F6FB] px-4 py-2.5 text-[14px] leading-relaxed break-words whitespace-pre-wrap">
                {b.texto}
              </p>
            ) : (
              <div key={i} className="flex max-w-[88%] gap-3">
                <Orbe lado={30} />
                <div className="min-w-0 pt-1 text-[14px] leading-relaxed">
                  <p className="font-medium break-words whitespace-pre-wrap">{b.texto}</p>
                  {b.puntos && (
                    <ul className="mt-2 space-y-1">
                      {b.puntos.map(([color, texto]) => (
                        <li key={texto} className="flex items-start gap-2.5 text-[13.5px] text-[#3F3B58]">
                          <span className="mt-[7px] size-2 shrink-0 rounded-full" style={{ background: color }} />
                          {texto}
                        </li>
                      ))}
                    </ul>
                  )}
                  {b.creada && (
                    <div className="mt-3 flex items-center gap-3 rounded-xl border border-[#ECEAF3] bg-white px-3.5 py-2.5">
                      <span className="size-2 shrink-0 rounded-full" style={{ background: COLOR_CATEGORIA[b.creada.categoria] }} />
                      <p className="min-w-0 flex-1 text-[13px] font-semibold break-words">{b.creada.texto}</p>
                      <span className="text-[12px] text-[#8D89A6]">{b.creada.categoria}</span>
                    </div>
                  )}
                  {b.nota && <p className="mt-1 text-[12px] text-[#A3A0B8]">{b.nota}</p>}
                </div>
              </div>
            )
          )}
          {esperando && (
            <div className="flex items-center gap-3">
              <Orbe lado={30} />
              <p className="animate-pulse text-[14px] text-[#8D89A6]">Pensando…</p>
            </div>
          )}
          {error && (
            <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-2.5 text-[13px] text-red-700">
              {error}
            </p>
          )}
        </div>

        {/* Identidad y herramientas en una sola columna: si la barra se sale, la caja de texto le tapa los clics. */}
        <div className="pointer-events-none absolute top-1 right-6 hidden w-[180px] flex-col items-center lg:flex">
          <Orbe lado={112} />
          <p className="mt-3 text-[17px] font-semibold">Asistente de socios</p>
          <p className="text-[12.5px] text-[#8D89A6]">WhatsApp · Portal web</p>
          <div className="pointer-events-auto mt-4 flex flex-col gap-1 rounded-full border border-[#E4DEFF] bg-white p-1.5 shadow-[0_10px_30px_-10px_rgba(58,12,227,0.35)] [@media(min-height:940px)]:mt-12">
            {herramientas.map((h) => (
              <button key={h.texto} type="button" onClick={h.onClick} title={h.texto} aria-label={h.texto} className="grid size-10 place-items-center rounded-full text-[#3F3B58] transition hover:bg-[#F1EEFF] hover:text-[#3A0CE3]">
                <h.icono className="size-[18px]" />
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="relative px-4 pb-4 sm:px-7 sm:pb-6">
        <div className="mb-3 flex gap-2 overflow-x-auto [scrollbar-width:none] 2xl:justify-center">
          {[...atajos, ...herramientas.map((h) => ({ ...h, soloMovil: true }))].map((a) => (
            <button
              key={a.texto}
              type="button"
              onClick={a.onClick}
              className={cn(
                "inline-flex h-9 shrink-0 items-center gap-2 rounded-xl border bg-white px-3 text-[13px] shadow-sm transition hover:border-[#C9C0FF] hover:text-[#3A0CE3]",
                a.activo ? "border-[#C9C0FF] text-[#3A0CE3]" : "border-[#ECEAF3] text-[#3F3B58]",
                "soloMovil" in a && "lg:hidden"
              )}
            >
              <a.icono className="size-4 text-[#8D89A6]" />
              {a.texto}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onEnviar();
          }}
          className="mx-auto max-w-[680px] rounded-[22px] bg-gradient-to-r from-[#B9ACFF] via-[#F3D9FF] to-[#FFC9A8] p-[1.5px] shadow-[0_16px_40px_-16px_rgba(58,12,227,0.5)]"
        >
          <div className="rounded-[21px] bg-white px-4 py-3">
            <textarea
              value={mensaje}
              maxLength={tope}
              onChange={(e) => onMensaje(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  onEnviar();
                }
              }}
              rows={2}
              aria-label="Mensaje"
              placeholder={ejemplo}
              className="w-full resize-none bg-transparent text-[14px] leading-relaxed outline-none placeholder:text-[#A3A0B8]"
            />
            <div className="mt-1 flex items-center">
              <button type="button" onClick={onAdjuntar} aria-label="Adjuntar documento" className="grid size-8 place-items-center rounded-lg text-[#6E6A86] hover:bg-[#F3F2F8]">
                <Plus className="size-5" />
              </button>
              {mensaje.length > tope * 0.75 && (
                <span className="ml-2 text-[11.5px] text-[#A3A0B8] tabular-nums">
                  {mensaje.length}/{tope}
                </span>
              )}
              <button
                type="button"
                onClick={dictar}
                aria-label="Dictar"
                aria-pressed={oyendo}
                className={cn("ml-auto grid size-9 place-items-center rounded-full hover:bg-[#F3F2F8]", oyendo ? "animate-pulse bg-rose-50 text-rose-600" : "text-[#6E6A86]")}
              >
                <Mic className="size-[18px]" />
              </button>
              <button aria-label="Enviar" disabled={esperando} className="ml-1 grid size-9 place-items-center rounded-full bg-[#3A0CE3] text-white shadow-[0_6px_16px_rgba(58,12,227,0.4)] hover:bg-[#3209C9] disabled:opacity-50">
                <Send className="size-4" />
              </button>
            </div>
          </div>
        </form>
      </div>
    </section>
  );
}
