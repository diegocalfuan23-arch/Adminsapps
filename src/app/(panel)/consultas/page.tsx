import { ConsultasVista, type PlanCatalogo } from "@/components/consola/consultas-vista";
import { llamarFacilapr } from "@/lib/facilapr";
import { consultasFacilagua } from "@/lib/metricas";

export const dynamic = "force-dynamic";

/** El momento de la petición: las fechas relativas («Hace 20 min») se calculan desde aquí, igual en servidor y navegador. */
const instante = () => Date.now();

export default async function ConsultasPage() {
  const [consultas, catalogo] = await Promise.all([consultasFacilagua(), llamarFacilapr<{ planes: PlanCatalogo[] }>("/api/interno/planes", {})]);
  const urlLogin = process.env.FACILAPR_URL ? new URL("/login", process.env.FACILAPR_URL).toString() : null;

  // Sin el catálogo de planes la pantalla sigue funcionando: solo no sugiere plan.
  return <ConsultasVista consultas={consultas} planes={catalogo.ok ? catalogo.datos.planes : []} urlLogin={urlLogin} ahora={instante()} />;
}
