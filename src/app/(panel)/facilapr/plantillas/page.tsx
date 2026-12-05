import { PlantillasVista } from "@/components/consola/plantillas-vista";
import { plantillasFacilapr } from "./acciones";

export const dynamic = "force-dynamic";

export default async function PlantillasPage() {
  const r = await plantillasFacilapr();
  if (!r.ok) {
    return <p className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">No se pudieron leer las plantillas: {r.error}</p>;
  }
  return <PlantillasVista inicial={r.datos} />;
}
