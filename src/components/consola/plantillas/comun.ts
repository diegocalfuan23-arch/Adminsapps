import type { BotonPlantilla, EncabezadoPlantilla, PlantillaMeta } from "@/app/(panel)/facilapr/plantillas/acciones";
import { MESES_CORTOS } from "@/lib/tiempo";

export const LIMITES = { total: 10, enlace: 2, llamar: 1, copiar: 1, textoBoton: 25, pie: 60, encabezado: 60 };

export type EstadoUi = "Aprobada" | "En revisión" | "Rechazada" | "Pausada" | "Desactivada";
export type CategoriaUi = "Utilidad" | "Marketing" | "Autenticación";

/** Una plantilla tal como la muestra el panel. */
export type Plantilla = {
  id: string;
  nombre: string;
  idioma: string;
  categoria: CategoriaUi;
  estado: EstadoUi;
  motivo: string | null;
  /** Null si Meta no dejó leer el texto: entonces no se puede editar. */
  cuerpo: string | null;
  ejemplos: string[];
  encabezado: EncabezadoPlantilla;
  pie: string | null;
  botones: BotonPlantilla[];
};

const ESTADOS: Record<string, EstadoUi> = {
  APPROVED: "Aprobada",
  PENDING: "En revisión",
  IN_APPEAL: "En revisión",
  REJECTED: "Rechazada",
  PAUSED: "Pausada",
  DISABLED: "Desactivada",
};

export function aPlantilla(p: PlantillaMeta): Plantilla {
  return {
    id: p.id,
    nombre: p.nombre,
    idioma: p.idioma,
    categoria: p.categoria === "MARKETING" ? "Marketing" : p.categoria === "AUTHENTICATION" ? "Autenticación" : "Utilidad",
    estado: ESTADOS[p.estado] ?? "En revisión",
    motivo: p.motivo,
    cuerpo: p.texto,
    ejemplos: p.ejemplos,
    // Mientras Facilapr no publique la versión que los manda, llegan sin estos tres.
    encabezado: p.encabezado ?? { tipo: "ninguno" },
    pie: p.pie ?? null,
    botones: p.botones ?? [],
  };
}

export const ESTADO_BADGE: Record<EstadoUi, "success" | "warning" | "danger"> = {
  Aprobada: "success",
  "En revisión": "warning",
  Rechazada: "danger",
  Pausada: "danger",
  Desactivada: "danger",
};

export const n = (v: number) => v.toLocaleString("es-CL");
export const pct = (v: number) => `${(v * 100).toLocaleString("es-CL", { maximumFractionDigits: 1 })}%`;
export const sum = (a: number[]) => a.reduce((s, v) => s + v, 0);

/** «19 dic» a partir de un día «2026-12-19». */
export const fechaCorta = (dia: string) => `${Number(dia.slice(8, 10))} ${MESES_CORTOS[Number(dia.slice(5, 7)) - 1].toLowerCase()}`;

/** Las variables {{n}} del texto, en orden y sin repetir. */
export const variables = (cuerpo: string) => [...new Set([...cuerpo.matchAll(/\{\{(\d+)\}\}/g)].map((m) => Number(m[1])))].sort((a, b) => a - b);

/** El texto con los ejemplos puestos, en una sola línea. */
export const textoConEjemplos = (cuerpo: string, ejemplos: string[]) =>
  cuerpo.replace(/\{\{(\d+)\}\}/g, (_, k) => ejemplos[Number(k) - 1] || `{{${k}}}`).replace(/\n+/g, " ");

/** Meta pide las respuestas rápidas juntas y aparte de los botones de acción. */
export const ordenarBotones = (b: BotonPlantilla[]) => [...b.filter((x) => x.tipo !== "respuesta"), ...b.filter((x) => x.tipo === "respuesta")];

/** El nombre que se muestra del comité, sin el «Comité de Agua Potable» de adelante. */
export const nombreCorto = (nombre: string) => nombre.replace(/^(comit[eé] de agua potable( rural)?|comit[eé] apr|apr)\s+/i, "").trim() || nombre;
