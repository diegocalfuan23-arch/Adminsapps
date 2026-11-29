import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { ajustesPublicados, comitesAsistente, documentosAsistente } from "@/lib/asistente";
import { panoramaAsistente } from "@/lib/asistente-panorama";
import { AsistenteVista } from "@/components/consola/asistente/vista";

export const dynamic = "force-dynamic";

const HORA = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Santiago", hour: "2-digit", hourCycle: "h23" });

async function saludo() {
  const sesion = await auth.api.getSession({ headers: await headers() });
  const nombre = sesion?.user.name?.trim().split(/\s+/)[0];
  const hora = Number(HORA.format(new Date()));
  const momento = hora < 6 || hora >= 20 ? "Buenas noches" : hora < 12 ? "Buenos días" : "Buenas tardes";
  return nombre ? `${momento}, ${nombre}` : momento;
}

export default async function AsistentePage() {
  let datos: [
    Awaited<ReturnType<typeof ajustesPublicados>>,
    Awaited<ReturnType<typeof comitesAsistente>>,
    Awaited<ReturnType<typeof documentosAsistente>>,
    Awaited<ReturnType<typeof panoramaAsistente>>,
  ];
  try {
    datos = await Promise.all([ajustesPublicados(), comitesAsistente(), documentosAsistente(), panoramaAsistente()]);
  } catch (e) {
    console.error("Asistente:", e);
    const causa = (e as { cause?: { message?: string } }).cause?.message ?? (e as Error).message;
    return <p className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">No se pudo leer la base de Facilapr: {causa}</p>;
  }
  const [ajustes, comites, documentos, panorama] = datos;

  return <AsistenteVista publicados={ajustes} comites={comites} documentos={documentos} panorama={panorama} saludo={await saludo()} />;
}
