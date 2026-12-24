"use server";

import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { llamarFacilapr } from "@/lib/facilapr";

/** El encabezado de una plantilla. Imagen, video y PDF solo se leen: crearlos pide subir un archivo de muestra a Meta. */
export type EncabezadoPlantilla = { tipo: "ninguno" } | { tipo: "texto"; texto: string } | { tipo: "imagen" | "video" | "documento" };

export type BotonPlantilla =
  | { tipo: "respuesta"; texto: string }
  | { tipo: "enlace"; texto: string; url: string; dinamico: boolean; ejemplo?: string }
  | { tipo: "llamar"; texto: string; telefono: string }
  | { tipo: "copiar"; ejemplo: string };

/** Encabezado, pie y botones de lo que se crea o edita. `undefined`: se deja lo que ya tiene. */
type Extras = { encabezado?: EncabezadoPlantilla; pie?: string | null; botones?: BotonPlantilla[] };

export type PlantillaMeta = {
  id: string;
  nombre: string;
  estado: string;
  idioma: string;
  motivo: string | null;
  categoria: string;
  texto: string | null;
  ejemplos: string[];
  encabezado: EncabezadoPlantilla;
  pie: string | null;
  botones: BotonPlantilla[];
};
export type DatosPlantillas = { plantillas: PlantillaMeta[]; propias: string[] };
export type EdicionPlantilla = { id: string; texto: string; ejemplos: string[] } & Extras;
export type NuevaPlantilla = { nombre: string; categoria: "UTILITY" | "MARKETING"; texto: string; ejemplos: string[] } & Extras;

type Resultado = { ok: true; datos: DatosPlantillas } | { ok: false; error: string };

/**
 * Las plantillas de WhatsApp del número de Facilapr. Con `crear` (una de la lista de Facilapr) o `nueva` (escrita
 * aquí), Facilapr le pide a Meta crearla: el token de Meta queda en Facilapr, nunca pasa por este panel.
 */
export async function plantillasFacilapr(pedido: { crear?: string; nueva?: NuevaPlantilla; editar?: EdicionPlantilla; eliminar?: { id: string; nombre: string } } = {}): Promise<Resultado> {
  const sesion = await auth.api.getSession({ headers: await headers() });
  if (!sesion) return { ok: false, error: "Sin sesión." };

  const r = await llamarFacilapr<DatosPlantillas>("/api/interno/plantillas", pedido);
  if (!r.ok) return { ok: false, error: r.error };
  return { ok: true, datos: { plantillas: r.datos.plantillas, propias: r.datos.propias } };
}

export type Recarga = { aprId: string; cantidad: number; categoria: "UTILIDAD" | "MARKETING"; cobro: "COMITE" | "CORTESIA"; motivo?: string };

/** Suma mensajes automáticos a un comité. El total lo calcula Facilapr y vuelve en la respuesta. */
export async function recargarMensajes(r: Recarga): Promise<{ ok: true; total: number } | { ok: false; error: string }> {
  const sesion = await auth.api.getSession({ headers: await headers() });
  if (!sesion) return { ok: false, error: "Sin sesión." };
  const res = await llamarFacilapr<{ total: number }>("/api/interno/recargas-whatsapp", r);
  return res.ok ? { ok: true, total: res.datos.total } : { ok: false, error: res.error };
}
