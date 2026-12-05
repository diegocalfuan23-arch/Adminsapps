"use server";

import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { llamarFacilapr } from "@/lib/facilapr";

export type PlantillaMeta = { nombre: string; estado: string; idioma: string; motivo: string | null };
export type DatosPlantillas = { plantillas: PlantillaMeta[]; propias: string[] };

/**
 * Las plantillas de WhatsApp del número de Facilapr. Con `crear`, Facilapr le pide a Meta crear esa plantilla
 * (el token de Meta queda en Facilapr, nunca pasa por este panel).
 */
export async function plantillasFacilapr(crear?: string): Promise<{ ok: true; datos: DatosPlantillas } | { ok: false; error: string }> {
  const sesion = await auth.api.getSession({ headers: await headers() });
  if (!sesion) return { ok: false, error: "Sin sesión." };

  const r = await llamarFacilapr<DatosPlantillas>("/api/interno/plantillas", crear ? { crear } : {});
  if (!r.ok) return { ok: false, error: r.error };
  return { ok: true, datos: { plantillas: r.datos.plantillas, propias: r.datos.propias } };
}
