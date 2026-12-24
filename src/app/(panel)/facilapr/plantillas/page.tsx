import { PlantillasVista } from "@/components/consola/plantillas/vista";
import { usoPlantillas } from "@/lib/plantillas-consola";
import { plantillasFacilapr } from "./acciones";

export const dynamic = "force-dynamic";

export default async function PlantillasPage() {
  const [r, uso] = await Promise.all([
    plantillasFacilapr(),
    usoPlantillas().catch((e) => {
      console.error("Plantillas: no se pudo leer el uso:", e);
      return null;
    }),
  ]);
  if (!r.ok) {
    return <p className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">No se pudieron leer las plantillas: {r.error}</p>;
  }
  if (!uso) {
    return <p className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">No se pudo leer el uso de las plantillas desde la base de Facilapr.</p>;
  }
  return <PlantillasVista inicial={r.datos} uso={uso} />;
}
