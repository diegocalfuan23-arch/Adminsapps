"use server";

import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { llamarFacilapr } from "@/lib/facilapr";

export type PlantillaMeta = {
  id: string;
  nombre: string;
  estado: string;
  idioma: string;
  motivo: string | null;
  categoria: string;
  texto: string | null;
  ejemplos: string[];
};
export type DatosPlantillas = { plantillas: PlantillaMeta[]; propias: string[] };
export type EdicionPlantilla = { id: string; texto: string; ejemplos: string[] };
export type NuevaPlantilla = { nombre: string; categoria: "UTILITY" | "MARKETING"; texto: string; ejemplos: string[] };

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
