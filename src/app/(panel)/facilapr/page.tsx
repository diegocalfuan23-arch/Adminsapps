import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { comitesConsola, extraResumen, seriesConsola } from "@/lib/consola";
import { diaEnChile, diasDesde, mesCorto, nombreMes, ultimosMeses } from "@/lib/tiempo";
import { CrearComite } from "@/components/crear-comite";
import { ResumenVista, type DatosResumen } from "@/components/resumen/resumen-vista";

export const dynamic = "force-dynamic";

const buscarComite = (nombre: string) => `/facilapr/comites?q=${encodeURIComponent(nombre)}`;
const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** El enlace de WhatsApp a un teléfono chileno, o null si no se puede armar. */
function whatsapp(telefono: string | null, mensaje: string) {
  const digitos = (telefono ?? "").replace(/\D/g, "");
  const completo = digitos.length === 9 ? `56${digitos}` : digitos.length === 11 && digitos.startsWith("56") ? digitos : null;
  return completo ? `https://wa.me/${completo}?text=${encodeURIComponent(mensaje)}` : null;
}

async function cargar() {
  const [comites, series, extra] = await Promise.all([comitesConsola(), seriesConsola(), extraResumen()]);
  return { comites, series, extra };
}

export default async function ConsolaPage() {
  const sesion = await auth.api.getSession({ headers: await headers() });
  const base = process.env.FACILAPR_URL ?? "https://facilapr.cl";

  let datos: Awaited<ReturnType<typeof cargar>>;
  try {
    datos = await cargar();
  } catch (e) {
    console.error("Consola:", e);
    const causa = (e as { cause?: { message?: string } }).cause?.message ?? (e as Error).message;
    return <p className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">No se pudo leer la base de Facilapr: {causa}</p>;
  }
  const { comites, series, extra } = datos;

  const hoy = diaEnChile();
  const mes = nombreMes(hoy.slice(0, 7));
  const [anterior] = ultimosMeses(2, hoy);
  const diaSemana = new Intl.DateTimeFormat("es-CL", { timeZone: "America/Santiago", weekday: "long" }).format(new Date());
  const diasMes = new Date(Date.UTC(Number(hoy.slice(0, 4)), Number(hoy.slice(5, 7)), 0)).getUTCDate();

  const clientes = comites.filter((c) => !c.prueba);
  const socios = clientes.reduce((s, c) => s + c.socios, 0);
  const ultimo = series.meses.length - 1;

  const resumen: DatosResumen = {
    hoyDia: Number(hoy.slice(8, 10)),
    diasMes,
    mes,
    filas: comites.map((c) => ({
      id: c.id,
      nombre: c.nombre,
      comuna: c.comuna,
      socios: c.socios,
      leidas: c.leidos,
      porAprobar: c.pendientes,
      habitual: c.habitual,
      diasSinEntrar: c.ultimoIngreso ? diasDesde(c.ultimoIngreso) : null,
      prueba: c.prueba,
      whatsapp: whatsapp(c.telefono, `Hola, soy Diego, de Facilapr. Vi que en ${mes} su comité todavía no ha cargado lecturas. ¿Necesitan ayuda?`),
      ficha: buscarComite(c.nombre),
    })),
    boletasMes: clientes.reduce((s, c) => s + c.boletasMes, 0),
    comitesConBoletas: clientes.filter((c) => c.boletasMes > 0).length,
    pagos: {
      monto: extra.pagosEnLinea.monto,
      cantidad: extra.pagosEnLinea.cantidad,
      tendencia: extra.pagosEnLinea.montoMesAnterior > 0 ? Math.round(((extra.pagosEnLinea.monto - extra.pagosEnLinea.montoMesAnterior) / extra.pagosEnLinea.montoMesAnterior) * 100) : null,
    },
    sociosMes: series.meses.map((m, k) => ({ m: mesCorto(m), mes: `${mayuscula(nombreMes(m))} ${m.slice(0, 4)}`, v: series.socios[k] })),
    sociosNuevos: ultimo > 0 ? series.socios[ultimo] - series.socios[ultimo - 1] : 0,
    anterior: extra.leidosMesAnterior > 0 && socios > 0 ? { pct: Math.round((extra.leidosMesAnterior / socios) * 100), dia: Number(extra.diaComparado.slice(8, 10)), mes: nombreMes(anterior) } : null,
  };

  const nombrePila = (sesion?.user.name ?? "").trim().split(/\s+/)[0];

  return (
    <>
      <header className="flex flex-wrap items-end gap-4 pt-2 pb-6">
        <div className="min-w-0">
          <h1 className="text-[28px] font-bold tracking-tight text-deep sm:text-[32px]">Hola{nombrePila ? `, ${nombrePila}` : ""}</h1>
          <p className="mt-0.5 text-[14px] text-muted-foreground">
            {mayuscula(diaSemana)} {Number(hoy.slice(8, 10))} de {mes} · así va FacilAPR este mes
          </p>
        </div>
        {/* Al abrir el formulario de comité nuevo (o mostrar su clave), la fila ocupa todo el ancho. */}
        <div className="ml-auto flex w-full flex-wrap items-center gap-2 has-[dl]:w-full has-[select]:w-full sm:w-auto">
          <CrearComite
            urlLogin={process.env.FACILAPR_URL ? new URL("/login", base).toString() : null}
            conTexto
            claseBoton="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-[14px] font-semibold text-white shadow-[0_8px_20px_-8px_rgb(54_7_243/0.7)] transition-colors hover:bg-[#2c05d1] max-sm:w-full"
          />
        </div>
      </header>

      <ResumenVista datos={resumen} />
    </>
  );
}
