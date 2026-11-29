"use client";

import { useRef, useState, useTransition } from "react";
import { BookOpen, Check, Clock, FileText, ListChecks, MessageSquare, Plus, Settings2, ShieldCheck, Sparkles, Trash2, Triangle, Upload, UserRound, type LucideIcon } from "lucide-react";
import { probarAsistente, publicarAsistente, revisarInstrucciones } from "@/app/(panel)/facilapr/acciones";
import { CapaConocimiento } from "@/components/consola/asistente/capa-conocimiento";
import { CapaGeneral } from "@/components/consola/asistente/capa-general";
import { Chat, type Boton, type Burbuja, type Modo } from "@/components/consola/asistente/chat";
import { Columna } from "@/components/consola/asistente/columna";
import { CARTA, COLOR_CATEGORIA, Interruptor, lineas } from "@/components/consola/asistente/piezas";
import { Ventana } from "@/components/consola/asistente/ventana";
import {
  AJUSTES_INICIALES,
  categoria,
  MAXIMO_REGLA,
  MAXIMO_REGLAS,
  REGLA_FIJA,
  type Ajustes,
  type ComiteAsistente,
  type Documento,
  type Mensaje,
  type Panorama,
  type Periodo,
} from "@/lib/asistente-comun";
import { cn } from "@/lib/utils";

const PERIODOS: Record<Periodo, { boton: string; frase: string; antes: string }> = {
  hoy: { boton: "Hoy", frase: "hoy", antes: "que ayer" },
  "7": { boton: "7 días", frase: "en 7 días", antes: "que 7 días antes" },
  "30": { boton: "30 días", frase: "en 30 días", antes: "que 30 días antes" },
};

const CANALES = ["WhatsApp", "Portal web"] as const;
const PREGUNTAS: [LucideIcon, string][] = [
  [MessageSquare, "¿Cuánto debo?"],
  [Clock, "¿A qué hora atienden?"],
  [MessageSquare, "¿Cuándo es el corte?"],
];
const SELECTOR = "h-8 max-w-full rounded-lg border border-[#E2DEF2] bg-white px-2 text-[12.5px] font-semibold text-[#16132B] outline-none";
/** Lo que pide el resumen escrito a mano, sin confundirlo con una indicación como «Resume en dos frases». */
const PIDE_RESUMEN = /^\s*(res[uú]m[ea]me|resumir el d[ií]a)/i;

/** Cómo cambió una cifra frente al periodo anterior, y si eso es bueno. */
function comparar(ahora: number | null, antes: number | null, antesQue: string, unidad = "", mejorSiSube = true) {
  if (ahora === null || antes === null || (ahora === 0 && antes === 0)) return { texto: "Sin datos para comparar", bien: null };
  const d = Math.round(ahora - antes);
  if (d === 0) return { texto: `Igual ${antesQue}`, bien: null };
  return { texto: `${Math.abs(d)}${unidad} ${d > 0 ? "más" : "menos"} ${antesQue}`, bien: d > 0 === mejorSiSube };
}

const porcentaje = (parte: number, total: number) => (total ? Math.round((parte / total) * 100) : null);
const duracion = (s: number | null) => (s === null ? "—" : s < 90 ? `${Math.round(s)} s` : `${Math.round(s / 60)} min`);

function resumen(saludo: string, p: Panorama, porRevisar: number): Burbuja {
  const { atendidos, whatsapp, resueltos, derivados } = p.periodos.hoy.actual;
  const repactar = p.periodos.hoy.repactar;
  const puntos: [string, string][] = [];
  puntos.push([
    "#3A0CE3",
    atendidos ? `${atendidos} ${atendidos === 1 ? "socio escribió" : "socios escribieron"}: ${whatsapp} por WhatsApp y ${atendidos - whatsapp} en el portal` : "Ningún socio ha escrito hoy",
  ]);
  if (atendidos) puntos.push(["#10B981", `${porcentaje(resueltos, atendidos)} % se resolvió sin pasar a la directiva`]);
  if (repactar) puntos.push(["#F43F5E", `${repactar === 1 ? "1 socio preguntó" : `${repactar} socios preguntaron`} por repactar deuda y se derivaron`]);
  else if (derivados) puntos.push(["#F43F5E", `${derivados === 1 ? "1 socio pasó" : `${derivados} socios pasaron`} a la directiva`]);
  if (p.ajustaronHoy) puntos.push(["#F59E0B", `${p.ajustaronHoy === 1 ? "1 comité ajustó" : `${p.ajustaronHoy} comités ajustaron`} cómo se atiende a sus socios`]);
  else if (porRevisar) puntos.push(["#F59E0B", `${porRevisar === 1 ? "1 comité espera" : `${porRevisar} comités esperan`} tu revisión`]);
  return { de: "ia", texto: `${saludo}. Así van las conversaciones con los socios hoy:`, puntos };
}

function contarCambios(a: Ajustes, publicados: Ajustes | null) {
  const p = publicados ?? AJUSTES_INICIALES;
  const campos = (["nombre", "tono", "instrucciones", "temasApagados"] as const).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(p[k])).length;
  const antes = new Map(p.reglas.map((r) => [r.id, `${r.activa}${r.texto}`]));
  const reglas = a.reglas.filter((r) => antes.get(r.id) !== `${r.activa}${r.texto}`).length + p.reglas.filter((r) => !a.reglas.some((x) => x.id === r.id)).length;
  // Sin nada publicado, publicar lo que viene por defecto ya es un cambio.
  return campos + reglas + (publicados ? 0 : 1);
}

export function AsistenteVista({
  publicados,
  comites,
  documentos,
  panorama,
  saludo,
}: {
  publicados: Ajustes | null;
  comites: ComiteAsistente[];
  documentos: Documento[];
  panorama: Panorama;
  /** «Buenas tardes, Diego». */
  saludo: string;
}) {
  const porRevisar = comites.filter((c) => c.propuesta !== null);

  const [ajustes, setAjustes] = useState(publicados ?? AJUSTES_INICIALES);
  const [periodo, setPeriodo] = useState<Periodo>("hoy");
  const [modo, setModo] = useState<Modo>("entrenar");
  const [mensaje, setMensaje] = useState("");
  const [entrenamiento, setEntrenamiento] = useState<Burbuja[]>(() => [resumen(saludo, panorama, porRevisar.length)]);
  const [prueba, setPrueba] = useState<Burbuja[]>([]);
  const [canal, setCanal] = useState<(typeof CANALES)[number]>("WhatsApp");
  const [comiteId, setComiteId] = useState(comites[0]?.id ?? "");
  const [esperando, setEsperando] = useState(false);
  const [errorPrueba, setErrorPrueba] = useState<string | null>(null);
  const [ventana, setVentana] = useState<"indicaciones" | "ajustes" | "conocimiento" | "subir" | null>(null);
  const [fichaId, setFichaId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const [pendiente, iniciar] = useTransition();
  const reloj = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** Sube cada vez que la prueba parte de cero: una respuesta de antes ya no se muestra. */
  const vuelta = useRef(0);

  const comite = comites.find((c) => c.id === comiteId) ?? comites[0];
  const delComite = comite ? (comite.propuesta ?? comite.aprobadas) : "";
  /** El comité cuyas indicaciones se están mirando. */
  const ficha = comites.find((c) => c.id === fichaId);
  const suyas = ficha ? lineas(ficha.propuesta ?? ficha.aprobadas) : [];
  const cambios = contarCambios(ajustes, publicados);
  const datos = panorama.periodos[periodo];
  const { antes, frase, boton } = PERIODOS[periodo];
  const generales = 1 + ajustes.reglas.filter((r) => r.activa).length;
  const llena = ajustes.reglas.length >= MAXIMO_REGLAS;

  function aviso(texto: string) {
    clearTimeout(reloj.current);
    setToast(texto);
    reloj.current = setTimeout(() => setToast(""), 2400);
  }

  function reiniciarPrueba() {
    vuelta.current++;
    setPrueba([]);
    setEsperando(false);
    setErrorPrueba(null);
  }

  function cambiarModo(m: Modo) {
    setModo(m);
    setMensaje("");
  }

  function dictarIndicacion(texto: string) {
    setVentana(null);
    setModo("entrenar");
    setMensaje(texto);
  }

  const resumirElDia = (pedido: string) => setEntrenamiento((m) => [...m, { de: "yo", texto: pedido }, resumen(saludo, panorama, porRevisar.length)]);

  function ensenar() {
    const texto = mensaje.trim();
    if (!texto) return;
    setMensaje("");
    if (PIDE_RESUMEN.test(texto)) return resumirElDia(texto);
    if (llena) {
      setMensaje(texto);
      setEntrenamiento((m) => [...m, { de: "ia", texto: `Ya hay ${MAXIMO_REGLAS} indicaciones, que es el máximo. Quita una en «Indicaciones» para agregar otra.` }]);
      return;
    }
    setAjustes((a) => ({ ...a, reglas: [...a.reglas, { id: `c-${Date.now().toString(36)}`, texto, activa: true }] }));
    setEntrenamiento((m) => [
      ...m,
      { de: "yo", texto },
      {
        de: "ia",
        texto: "Listo, la agregué como indicación general: se suma a las que cada comité tiene para sus socios. Se aplica al publicar.",
        creada: { texto, categoria: categoria(texto) },
      },
    ]);
  }

  async function preguntar(texto: string) {
    const t = texto.trim();
    if (!t || esperando || !comite) return;
    const previas = prueba;
    const nuevas: Burbuja[] = [...previas, { de: "yo", texto: t }];
    setPrueba(nuevas);
    setMensaje("");
    setErrorPrueba(null);
    setEsperando(true);
    // Solo lo último, y partiendo por un mensaje del socio.
    const mensajes: Mensaje[] = nuevas.slice(-15).map((b) => ({ rol: b.de === "yo" ? "user" : "assistant", texto: b.texto.slice(0, 1000) }));
    while (mensajes[0].rol !== "user") mensajes.shift();
    const turno = vuelta.current;
    const r = await probarAsistente({ aprId: comite.id, ajustes, instrucciones: delComite, mensajes });
    if (turno !== vuelta.current) return;
    setEsperando(false);
    if (r.ok) setPrueba((c) => [...c, { de: "ia", texto: r.texto, nota: r.derivado ? "Se derivó a la directiva" : undefined }]);
    else {
      // Sin respuesta, el mensaje vuelve a la caja para reintentar.
      setPrueba(previas);
      setMensaje(t);
      setErrorPrueba(r.error);
    }
  }

  function publicar() {
    setError(null);
    const limpios: Ajustes = { ...ajustes, nombre: ajustes.nombre.trim(), instrucciones: ajustes.instrucciones.trim() };
    iniciar(async () => {
      const r = await publicarAsistente(limpios, []);
      if (!r.ok) return setError(r.error);
      setAjustes((a) => (a === ajustes ? limpios : a));
      aviso("Cambios publicados en todos los comités");
    });
  }

  function revisar(c: ComiteAsistente, decision: "aprobar" | "cambios") {
    if (c.propuesta === null) return;
    const propuesta = c.propuesta;
    setError(null);
    iniciar(async () => {
      const r = await revisarInstrucciones({ aprId: c.id, decision, propuesta });
      if (!r.ok) return setError(r.error);
      setFichaId(null);
      aviso(decision === "aprobar" ? "Indicaciones aprobadas" : "Se pidió corrección a la directiva");
    });
  }

  function verComite(c: ComiteAsistente) {
    setError(null);
    setFichaId(c.id);
  }

  function probarCon(c: ComiteAsistente) {
    if (c.id !== comiteId) reiniciarPrueba();
    setComiteId(c.id);
    setFichaId(null);
    cambiarModo("probar");
  }

  const atajos: Boton[] =
    modo === "entrenar"
      ? [
          { icono: FileText, texto: "Resumir el día", onClick: () => resumirElDia("Resúmeme el día") },
          { icono: Plus, texto: "Crear indicación", onClick: () => setMensaje("A partir de ahora, ") },
          { icono: ListChecks, texto: "Revisar comités", onClick: () => (porRevisar[0] ? verComite(porRevisar[0]) : aviso("No hay comités por revisar")) },
          { icono: Upload, texto: "Subir documento", onClick: () => setVentana("subir") },
        ]
      : PREGUNTAS.map(([icono, texto]) => ({
          icono,
          texto,
          onClick: () => preguntar(texto),
          activo: prueba.findLast((b) => b.de === "yo")?.texto === texto,
        }));

  const herramientas: Boton[] = [
    { icono: Sparkles, texto: "Indicaciones", onClick: () => setVentana("indicaciones") },
    { icono: BookOpen, texto: "Conocimiento", onClick: () => setVentana("conocimiento") },
    { icono: Settings2, texto: "Ajustes", onClick: () => setVentana("ajustes") },
  ];

  const { actual, anterior } = datos;
  const resueltas = porcentaje(actual.resueltos, actual.atendidos);
  const cifras: [LucideIcon, string, string, ReturnType<typeof comparar>, string][] = [
    [MessageSquare, "Socios atendidos", String(actual.atendidos), comparar(actual.atendidos, anterior.atendidos, antes), "text-[#3A0CE3]"],
    [Check, "Resueltas", resueltas === null ? "—" : `${resueltas} %`, comparar(resueltas, porcentaje(anterior.resueltos, anterior.atendidos), antes, " pts"), "text-emerald-600"],
    [UserRound, "A la directiva", String(actual.derivados), comparar(actual.derivados, anterior.derivados, antes, "", false), "text-amber-600"],
    [Clock, "Respuesta", duracion(actual.respuesta), comparar(actual.respuesta, anterior.respuesta, antes, " s", false), "text-sky-600"],
  ];

  return (
    <>
      <header className="mb-4 flex flex-wrap items-center gap-3">
        <div className="mr-auto min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[22px] font-semibold tracking-[-0.02em] sm:text-[24px]">Asistente de socios</h1>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#E4DEFF] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#3A0CE3]">
              <ShieldCheck className="size-3" aria-hidden />
              Solo super admin
            </span>
          </div>
          <p className="mt-0.5 text-[13px] text-[#8D89A6]">Tus instrucciones generales + las que agrega cada comité para sus socios</p>
        </div>
        <div className="flex rounded-xl border border-[#ECEAF3] bg-white p-1 text-[12.5px] font-medium">
          {(["hoy", "7", "30"] as const).map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={periodo === p}
              onClick={() => setPeriodo(p)}
              className={cn("h-7 rounded-lg px-2.5 transition", periodo === p ? "bg-[#F1EEFF] font-semibold text-[#3A0CE3]" : "text-[#6E6A86]")}
            >
              {PERIODOS[p].boton}
            </button>
          ))}
        </div>
        <button
          type="button"
          disabled={!cambios || pendiente}
          onClick={publicar}
          className="inline-flex h-9 items-center gap-2 rounded-xl bg-[#16132B] px-4 text-[13px] font-semibold text-white transition hover:bg-[#2A2550] disabled:bg-[#ECEAF3] disabled:text-[#A3A0B8]"
        >
          {cambios ? (
            <>
              <span className="size-1.5 rounded-full bg-amber-400" />
              Publicar {cambios} {cambios === 1 ? "cambio" : "cambios"}
            </>
          ) : (
            "Todo publicado"
          )}
        </button>
      </header>

      {error && !ficha && (
        <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-[13px] text-red-700">
          {error}
        </p>
      )}

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {cifras.map(([Icono, titulo, valor, cambio, tono]) => (
              <div key={titulo} className={cn(CARTA, "p-4")}>
                <p className="flex items-center gap-1.5 text-[12.5px] font-medium text-[#3F3B58]">
                  <Icono className={cn("size-4 shrink-0", tono)} aria-hidden />
                  <span className="truncate">{titulo}</span>
                </p>
                <p className="mt-3 text-[30px] leading-none font-semibold tracking-[-0.02em] tabular-nums">{valor}</p>
                <p className="mt-3 flex items-center gap-1.5 text-[12.5px] text-[#8D89A6]">
                  {cambio.bien !== null && (
                    <Triangle className={cn("size-2.5 shrink-0", cambio.bien ? "fill-emerald-500 text-emerald-500" : "rotate-180 fill-rose-500 text-rose-500")} aria-label={cambio.bien ? "Mejor" : "Peor"} />
                  )}
                  <span title={cambio.texto} className="truncate">
                    {cambio.texto}
                  </span>
                </p>
              </div>
            ))}
          </div>

          <Chat
            modo={modo}
            onModo={cambiarModo}
            burbujas={modo === "entrenar" ? entrenamiento : prueba}
            esperando={modo === "probar" && esperando}
            error={modo === "probar" ? errorPrueba : null}
            encabezado={
              modo === "probar" && comite ? (
                <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-[#6E6A86]">
                  Socio por
                  <select
                    value={canal}
                    onChange={(e) => {
                      setCanal(e.target.value as (typeof CANALES)[number]);
                      reiniciarPrueba();
                    }}
                    aria-label="Canal"
                    className={SELECTOR}
                  >
                    {CANALES.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                  de
                  <select
                    value={comite.id}
                    onChange={(e) => {
                      setComiteId(e.target.value);
                      reiniciarPrueba();
                    }}
                    aria-label="Comité"
                    className={SELECTOR}
                  >
                    {comites.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre}
                      </option>
                    ))}
                  </select>
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#F6F4FF] px-2 py-1 text-[11.5px] text-[#5E5A78]">
                    Responde con <b className="font-semibold text-[#16132B]">{generales} generales</b> + <b className="font-semibold text-[#16132B]">{lineas(delComite).length} del comité</b>
                  </span>
                </div>
              ) : null
            }
            atajos={atajos}
            herramientas={herramientas}
            mensaje={mensaje}
            onMensaje={setMensaje}
            onEnviar={() => (modo === "entrenar" ? ensenar() : preguntar(mensaje))}
            onAdjuntar={() => setVentana("subir")}
            aviso={aviso}
            tope={modo === "entrenar" ? MAXIMO_REGLA : 1000}
            ejemplo={
              modo === "entrenar"
                ? "Enséñale cómo responder a los socios. Ej: si preguntan por el subsidio…"
                : canal === "WhatsApp"
                  ? "Escribe como socio por WhatsApp…"
                  : "Escribe como socio en el portal…"
            }
          />
        </div>

        <Columna
          comites={comites}
          datos={datos}
          canales={panorama.canales}
          actividad={panorama.actividad}
          periodo={boton}
          cuando={frase}
          onComite={verComite}
          onIndicaciones={() => setVentana("indicaciones")}
          onSugerencia={() => dictarIndicacion("Si un socio quiere repactar, dile que lo evalúa la directiva y pídele su RUT.")}
        />
      </div>

      {ventana === "indicaciones" && (
        <Ventana titulo="Indicaciones generales" lado onCerrar={() => setVentana(null)}>
          <ul className="min-h-0 flex-1 divide-y divide-[#F0EEF8] overflow-y-auto">
            {[{ id: "fija", texto: REGLA_FIJA, activa: true }, ...ajustes.reglas].map((r) => {
              const fija = r.id === "fija";
              const cat = fija ? "Seguridad" : categoria(r.texto);
              return (
                <li key={r.id} className="flex items-center gap-3 px-5 py-3">
                  <span className="size-2 shrink-0 rounded-full" style={{ background: COLOR_CATEGORIA[cat] }} />
                  <div className="min-w-0 flex-1">
                    <p className={cn("text-[13.5px] font-medium break-words", !r.activa && "text-[#A3A0B8]")}>{r.texto}</p>
                    <p className="text-[12px] text-[#8D89A6]">
                      {cat}
                      {fija ? " · obligatoria" : ""}
                    </p>
                  </div>
                  {/* Solo las que se agregaron aquí se pueden quitar; Facilapr reconoce las demás. */}
                  {r.id.startsWith("c-") && (
                    <button
                      type="button"
                      onClick={() => setAjustes((a) => ({ ...a, reglas: a.reglas.filter((x) => x.id !== r.id) }))}
                      aria-label={`Quitar ${r.texto}`}
                      className="grid size-8 shrink-0 place-items-center rounded-lg text-[#B4B0C8] hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  )}
                  <Interruptor
                    on={r.activa}
                    disabled={fija}
                    nombre={r.texto}
                    onChange={() => setAjustes((a) => ({ ...a, reglas: a.reglas.map((x) => (x.id === r.id ? { ...x, activa: !x.activa } : x)) }))}
                  />
                </li>
              );
            })}
          </ul>
          <div className="border-t border-[#F0EEF8] p-4">
            <button
              type="button"
              disabled={llena}
              onClick={() => dictarIndicacion("A partir de ahora, ")}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#3A0CE3] text-[13.5px] font-semibold text-white disabled:opacity-40"
            >
              <Plus className="size-4" />
              Nueva indicación
            </button>
          </div>
        </Ventana>
      )}

      {ventana === "ajustes" && (
        <Ventana titulo="Ajustes" onCerrar={() => setVentana(null)}>
          <div className="min-h-0 overflow-y-auto">
            <CapaGeneral ajustes={ajustes} onCambiar={(parte) => setAjustes((a) => ({ ...a, ...parte }))} />
          </div>
        </Ventana>
      )}

      {(ventana === "conocimiento" || ventana === "subir") && (
        <Ventana titulo="Conocimiento" onCerrar={() => setVentana(null)}>
          <div className="min-h-0 overflow-y-auto">
            <CapaConocimiento documentos={documentos} comites={comites} aviso={aviso} abrirSubida={ventana === "subir"} />
          </div>
        </Ventana>
      )}

      {ficha && (
        <Ventana
          titulo={ficha.nombre}
          detalle={
            suyas.length
              ? `${ficha.propuesta !== null ? "Por revisar" : "Indicaciones vigentes"}${ficha.editado ? ` · ${ficha.editado}` : ""}`
              : "Solo usa las indicaciones generales"
          }
          onCerrar={() => setFichaId(null)}
        >
          {suyas.length ? (
            <ol className="min-h-0 space-y-2 overflow-y-auto p-5">
              {suyas.map((texto, i) => (
                <li key={i} className="flex gap-3 rounded-xl bg-[#F7F6FB] px-3.5 py-3 text-[13.5px]">
                  <span className="text-[#A3A0B8] tabular-nums">{i + 1}</span>
                  <span className="min-w-0 break-words">{texto}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="p-8 text-center text-[13px] text-[#A3A0B8]">Sin indicaciones propias</p>
          )}
          {error && (
            <p role="alert" className="mx-5 mb-3 rounded-xl bg-red-50 px-4 py-3 text-[13px] text-red-700">
              {error}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2 border-t border-[#F0EEF8] px-5 py-4">
            <button type="button" onClick={() => probarCon(ficha)} className="mr-auto inline-flex h-10 items-center gap-2 rounded-xl px-2 text-[13.5px] font-semibold text-[#3A0CE3] hover:bg-[#F1EEFF]">
              <MessageSquare className="size-4" />
              Probar como socio
            </button>
            {ficha.propuesta !== null && (
              <>
                <button type="button" disabled={pendiente} onClick={() => revisar(ficha, "cambios")} className="h-10 rounded-xl border border-[#E2DEF2] px-4 text-[13.5px] font-semibold disabled:opacity-50">
                  Pedir cambios
                </button>
                <button type="button" disabled={pendiente} onClick={() => revisar(ficha, "aprobar")} className="h-10 rounded-xl bg-[#3A0CE3] px-5 text-[13.5px] font-semibold text-white disabled:opacity-50">
                  Aprobar
                </button>
              </>
            )}
          </div>
        </Ventana>
      )}

      {toast && (
        <div role="status" className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-2xl bg-[#110C2E] px-4 py-3 text-[13.5px] font-medium text-white shadow-2xl">
          <span className="grid size-5 place-items-center rounded-full bg-[#8F7BFF] text-[#110C2E]">
            <Check className="size-3" strokeWidth={3} />
          </span>
          {toast}
        </div>
      )}
    </>
  );
}
