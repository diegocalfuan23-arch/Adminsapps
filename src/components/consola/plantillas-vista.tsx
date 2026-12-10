"use client";

import { Fragment, useRef, useState, useTransition } from "react";
import { Braces, Loader2, Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import { TARJETA } from "@/components/consola/piezas";
import { plantillasFacilapr, type DatosPlantillas, type NuevaPlantilla } from "@/app/(panel)/facilapr/plantillas/acciones";
import { cn } from "@/lib/utils";

const CAMPO = "w-full rounded-xl border border-[#E7E4F3] bg-white px-4 py-2 text-[14px] outline-none focus:border-[#3A0CE3]";

/** Las variables {{n}} del texto, en orden y sin repetir. */
const variablesDe = (texto: string) => [...new Set([...texto.matchAll(/\{\{(\d+)\}\}/g)].map((m) => Number(m[1])))].sort((a, b) => a - b);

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

  // La plantilla que se está editando: su texto y los ejemplos de cada variable.
  const [edicion, setEdicion] = useState<{ id: string; nombre: string; texto: string; ejemplos: string[] } | null>(null);
  const varsEdicion = edicion ? variablesDe(edicion.texto) : [];

  function guardarEdicion(e: React.FormEvent) {
    e.preventDefault();
    if (!edicion) return;
    pedir("__editar", { editar: { id: edicion.id, texto: edicion.texto, ejemplos: varsEdicion.map((_, k) => edicion.ejemplos[k] ?? "") } }, () => setEdicion(null));
  }

  function eliminar(p: { id: string; nombre: string; idioma: string }) {
    if (!confirm(`¿Eliminar ${p.nombre} (${p.idioma})? Los envíos que la usan dejan de salir y Meta no deja reusar el nombre por unas 4 semanas.`)) return;
    pedir(`__eliminar_${p.id}`, { eliminar: { id: p.id, nombre: p.nombre } }, () => setEdicion(null));
  }

  const [nueva, setNueva] = useState<NuevaPlantilla>({ nombre: "", categoria: "UTILITY", texto: "", ejemplos: [] });
  const textoRef = useRef<HTMLTextAreaElement>(null);
  const vars = variablesDe(nueva.texto);

  function pedir(clave: string, pedido: Parameters<typeof plantillasFacilapr>[0], alTerminar?: () => void) {
    setError(null);
    setCreando(clave);
    iniciar(async () => {
      const r = await plantillasFacilapr(pedido);
      if (r.ok) {
        setDatos(r.datos);
        alTerminar?.();
      } else setError(r.error);
      setCreando(null);
    });
  }

  const crear = (nombre: string) => pedir(nombre, { crear: nombre });

  /** Pone la siguiente variable donde está el cursor. */
  function agregarVariable() {
    const n = (vars.at(-1) ?? 0) + 1;
    const el = textoRef.current;
    const i = el?.selectionStart ?? nueva.texto.length;
    const texto = `${nueva.texto.slice(0, i)}{{${n}}}${nueva.texto.slice(el?.selectionEnd ?? i)}`;
    setNueva({ ...nueva, texto });
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(i + `{{${n}}}`.length, i + `{{${n}}}`.length);
    });
  }

  function crearNueva(e: React.FormEvent) {
    e.preventDefault();
    pedir("__nueva", { nueva: { ...nueva, ejemplos: vars.map((_, k) => nueva.ejemplos[k] ?? "") } }, () =>
      setNueva({ nombre: "", categoria: "UTILITY", texto: "", ejemplos: [] })
    );
  }

  return (
    <>
      <header className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold tracking-[-0.025em] sm:text-[32px]">Plantillas</h1>
          <p className="text-[14.5px] text-[#8D89A6]">WhatsApp del número de Facilapr</p>
        </div>
        <button
          type="button"
          disabled={pendiente}
          onClick={() => pedir("__actualizar", {})}
          className="inline-flex items-center gap-2 rounded-xl border border-[#E7E4F3] bg-white px-4 py-2 text-[13.5px] font-medium disabled:opacity-60"
        >
          <RefreshCw className={cn("size-4", creando === "__actualizar" && "animate-spin")} />
          Actualizar
        </button>
      </header>

      {error && <p className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}

      <form onSubmit={crearNueva} className={cn(TARJETA, "mt-6 flex flex-col gap-4 p-6")}>
        <h2 className="text-[17px] font-semibold tracking-tight">Nueva plantilla</h2>
        <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
          <input
            required
            value={nueva.nombre}
            onChange={(e) => setNueva({ ...nueva, nombre: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "_") })}
            placeholder="nombre_de_plantilla"
            className={cn(CAMPO, "font-mono")}
          />
          <div className="flex rounded-xl bg-[#F5F4FA] p-1 text-[13.5px]">
            {(
              [
                ["UTILITY", "Utilidad"],
                ["MARKETING", "Marketing"],
              ] as const
            ).map(([valor, texto]) => (
              <button
                key={valor}
                type="button"
                onClick={() => setNueva({ ...nueva, categoria: valor })}
                className={cn("rounded-lg px-4 py-1", nueva.categoria === valor ? "bg-white font-medium text-[#3A0CE3] shadow-sm" : "text-[#6E6A86]")}
              >
                {texto}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <textarea
            ref={textoRef}
            required
            rows={6}
            maxLength={1024}
            value={nueva.texto}
            onChange={(e) => setNueva({ ...nueva, texto: e.target.value })}
            placeholder="Hola {{1}}, …"
            className={cn(CAMPO, "resize-y")}
          />
          <div className="flex items-center justify-between text-[12.5px] text-[#8D89A6]">
            <button type="button" onClick={agregarVariable} className="inline-flex items-center gap-1 font-medium text-[#3A0CE3]">
              <Braces className="size-4" />
              Variable
            </button>
            <span className="tabular-nums">{nueva.texto.length}/1024</span>
          </div>
        </div>
        {vars.length > 0 && (
          <div className="grid gap-2 sm:grid-cols-2">
            {vars.map((n, k) => (
              <label key={n} className="flex items-center gap-2">
                <span className="w-12 shrink-0 font-mono text-[13px] text-[#8D89A6]">{`{{${n}}}`}</span>
                <input
                  required
                  value={nueva.ejemplos[k] ?? ""}
                  onChange={(e) => {
                    const ejemplos = [...nueva.ejemplos];
                    ejemplos[k] = e.target.value;
                    setNueva({ ...nueva, ejemplos });
                  }}
                  placeholder="Ejemplo"
                  className={CAMPO}
                />
              </label>
            ))}
          </div>
        )}
        <button
          type="submit"
          disabled={pendiente}
          className="inline-flex items-center justify-center gap-2 self-end rounded-xl bg-[#3A0CE3] px-4 py-2 text-[13.5px] font-medium text-white disabled:opacity-60"
        >
          {creando === "__nueva" ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
          Crear
        </button>
      </form>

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
              <th className="px-6 py-4 font-medium">Categoría</th>
              <th className="px-6 py-4 font-medium">Estado</th>
              <th className="px-6 py-4" />
            </tr>
          </thead>
          <tbody>
            {filas.map((p) => {
              const e = ESTADO[p.estado] ?? { texto: p.estado, chip: "bg-[#F5F4FA] text-[#6E6A86]" };
              return (
                <Fragment key={`${p.nombre}-${p.idioma}`}>
                  <tr className="border-t border-[#F0EEF8]">
                    <td className="px-6 py-4 font-mono">{p.nombre}</td>
                    <td className="px-6 py-4 text-[#6E6A86]">{p.idioma}</td>
                    <td className={cn("px-6 py-4", p.categoria === "MARKETING" ? "font-medium text-rose-600" : "text-[#6E6A86]")}>
                      {p.categoria === "UTILITY" ? "Utilidad" : p.categoria === "MARKETING" ? "Marketing" : p.categoria === "AUTHENTICATION" ? "Autenticación" : p.categoria}
                    </td>
                    <td className="px-6 py-4">
                      <span className={cn("rounded-full px-2 py-1 text-[12.5px] font-medium", e.chip)}>{e.texto}</span>
                      {p.motivo && <span className="ml-2 text-[12.5px] text-[#8D89A6]">{p.motivo}</span>}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <span className="inline-flex items-center gap-4">
                      {p.texto && (
                        <button
                          type="button"
                          disabled={pendiente}
                          onClick={() => setEdicion({ id: p.id, nombre: p.nombre, texto: p.texto!, ejemplos: p.ejemplos })}
                          className="inline-flex items-center gap-1 text-[13.5px] font-medium text-[#3A0CE3] disabled:opacity-60"
                        >
                          <Pencil className="size-4" />
                          Editar
                        </button>
                      )}
                        <button
                          type="button"
                          disabled={pendiente}
                          onClick={() => eliminar(p)}
                          className="inline-flex items-center gap-1 text-[13.5px] font-medium text-rose-600 disabled:opacity-60"
                        >
                          {creando === `__eliminar_${p.id}` ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
                          Eliminar
                        </button>
                      </span>
                    </td>
                  </tr>
                  {edicion?.id === p.id && (
                    <tr className="border-t border-[#F0EEF8] bg-[#FAF9FE]">
                      <td colSpan={5} className="px-6 py-4">
                        <form onSubmit={guardarEdicion} className="flex flex-col gap-4">
                          <textarea
                            required
                            rows={8}
                            maxLength={1024}
                            value={edicion.texto}
                            onChange={(ev) => setEdicion({ ...edicion, texto: ev.target.value })}
                            className={cn(CAMPO, "resize-y")}
                          />
                          {varsEdicion.length > 0 && (
                            <div className="grid gap-2 sm:grid-cols-2">
                              {varsEdicion.map((n, k) => (
                                <label key={n} className="flex items-center gap-2">
                                  <span className="w-12 shrink-0 font-mono text-[13px] text-[#8D89A6]">{`{{${n}}}`}</span>
                                  <input
                                    required
                                    value={edicion.ejemplos[k] ?? ""}
                                    onChange={(ev) => {
                                      const ejemplos = [...edicion.ejemplos];
                                      ejemplos[k] = ev.target.value;
                                      setEdicion({ ...edicion, ejemplos });
                                    }}
                                    placeholder="Ejemplo"
                                    className={CAMPO}
                                  />
                                </label>
                              ))}
                            </div>
                          )}
                          <div className="flex items-center justify-between gap-4 text-[12.5px] text-[#8D89A6]">
                            <span>Meta la revisa de nuevo. Se puede editar una vez cada 24 horas.</span>
                            <span className="flex gap-2">
                              <button type="button" onClick={() => setEdicion(null)} className="rounded-xl border border-[#E7E4F3] bg-white px-4 py-2 text-[13.5px] font-medium text-[#6E6A86]">
                                Cancelar
                              </button>
                              <button type="submit" disabled={pendiente} className="inline-flex items-center gap-2 rounded-xl bg-[#3A0CE3] px-4 py-2 text-[13.5px] font-medium text-white disabled:opacity-60">
                                {creando === "__editar" && <Loader2 className="size-4 animate-spin" />}
                                Guardar
                              </button>
                            </span>
                          </div>
                        </form>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </section>
    </>
  );
}
