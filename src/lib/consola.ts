import { sql } from "drizzle-orm";
import { dbFacilagua } from "@/lib/db";
import { diaEnChile, ultimosMeses } from "@/lib/tiempo";

/**
 * Lo que muestra la consola de Facilapr, leído de su base (solo lectura).
 *
 * A diferencia de las métricas sueltas, aquí un error no se calla: la página lo muestra. Una consulta que falla en
 * silencio se ve igual que «no hay datos», y así una columna borrada puede pasar meses sin que nadie se entere.
 */

async function leer<T>(consulta: string): Promise<T[]> {
  const r = await dbFacilagua().execute(sql.raw(consulta));
  return r.rows as T[];
}

/** La fecha de una columna `timestamp` (guardada en UTC) llevada al mes de Chile. */
const mesDe = (columna: string) => `to_char((${columna} at time zone 'UTC') at time zone 'America/Santiago', 'YYYY-MM')`;
/** Y al día de Chile. */
const diaDe = (columna: string) => `to_char((${columna} at time zone 'UTC') at time zone 'America/Santiago', 'YYYY-MM-DD')`;

/** Las cuentas de demostración y de prueba (no son clientes): se reconocen por su nombre. */
export const esCuentaDePrueba = (nombre: string) => /demo|prueba/i.test(nombre);

export type EstadoComite = "al-dia" | "cargando" | "por-aprobar" | "sin-lecturas";

export type ComiteConsola = {
  id: string;
  nombre: string;
  slug: string | null;
  comuna: string | null;
  /** Mes «AAAA-MM» en que creó su cuenta. */
  alta: string;
  pruebaHasta: Date | null;
  socios: number;
  boletas: number;
  /**
   * Socios activos con una lectura de este mes o cargada este mes (sin las rechazadas). Hay comités que facturan
   * meses atrasados: si solo se mirara el periodo, uno que acaba de cargar todo figuraría «sin lecturas».
   */
  leidos: number;
  pendientes: number;
  /** Cuándo cargó lecturas por última vez. */
  ultimaLectura: Date | null;
  /** El teléfono del comité, si lo completó en Configuración. */
  telefono: string | null;
  estado: EstadoComite;
  /** Boletas de este mes (sin las anuladas). */
  boletasMes: number;
  /** El día del mes en que suele terminar de cargar sus lecturas (promedio de los tres meses anteriores); null si no hay historia. */
  habitual: number | null;
  /** Cuándo entró por última vez quien administra el comité. */
  ultimoIngreso: Date | null;
  /** Cuenta de demostración o de prueba: no cuenta en las cifras de clientes. */
  prueba: boolean;
};

function estadoDe(c: { socios: number; leidos: number; pendientes: number }): EstadoComite {
  if (c.pendientes > 0) return "por-aprobar";
  if (c.leidos === 0) return "sin-lecturas";
  return c.leidos < c.socios ? "cargando" : "al-dia";
}

export async function comitesConsola(): Promise<ComiteConsola[]> {
  const mes = diaEnChile().slice(0, 7);
  const anteriores = ultimosMeses(4).slice(0, 3).map((m) => `'${m}'`).join(",");
  const delComite = (tabla: string, alias: string) => `from "${tabla}" ${alias} join "Socio" s on s.id = ${alias}."socioId" where s."aprId" = a.id`;
  const filas = await leer<Omit<ComiteConsola, "estado" | "pruebaHasta" | "ultimaLectura" | "ultimoIngreso" | "prueba"> & { prueba_hasta: string | null; ultima_lectura: string | null; ultimo_ingreso: string | null }>(
    `select a.id, trim(a.nombre) as nombre, a.slug, a.comuna, a.telefono,
       ${mesDe(`a."createdAt"`)} as alta,
       (a."pruebaHasta" at time zone 'UTC') as prueba_hasta,
       (select count(*)::int from "Socio" s where s."aprId" = a.id and s.activo) as socios,
       (select count(*)::int ${delComite("Boleta", "b")} and b.estado::text <> 'ANULADA') as boletas,
       (select count(distinct l."socioId")::int ${delComite("Lectura", "l")} and s.activo and l.estado::text <> 'RECHAZADA'
          and (l.periodo = '${mes}' or ${mesDe(`l."createdAt"`)} = '${mes}')) as leidos,
       (select count(*)::int ${delComite("Lectura", "l")} and l.estado::text = 'PENDIENTE') as pendientes,
       ((select max(l."createdAt") ${delComite("Lectura", "l")}) at time zone 'UTC') as ultima_lectura,
       (select count(*)::int ${delComite("Boleta", "b")} and b.estado::text <> 'ANULADA' and b.periodo = '${mes}') as "boletasMes",
       (select round(avg(d))::int from (
          select max(extract(day from (l."createdAt" at time zone 'UTC') at time zone 'America/Santiago'))::int as d
          ${delComite("Lectura", "l")} and l.estado::text <> 'RECHAZADA' and l.periodo in (${anteriores}) and ${mesDe(`l."createdAt"`)} = l.periodo
          group by l.periodo) m) as habitual,
       ((select max(se."createdAt") from session se join "user" p on p.id = se."userId" where p."aprId" = a.id and p.rol::text <> 'SOCIO') at time zone 'UTC') as ultimo_ingreso
     from "Apr" a
     order by socios desc, a.nombre`
  );
  return filas.map(({ prueba_hasta, ultima_lectura, ultimo_ingreso, ...c }) => ({
    ...c,
    pruebaHasta: prueba_hasta ? new Date(prueba_hasta) : null,
    ultimaLectura: ultima_lectura ? new Date(ultima_lectura) : null,
    ultimoIngreso: ultimo_ingreso ? new Date(ultimo_ingreso) : null,
    prueba: esCuentaDePrueba(c.nombre),
    estado: estadoDe(c),
  }));
}

export type ExtraResumen = {
  /** Socios que ya tenían lectura el mismo día del mes anterior (clientes, sin cuentas de prueba). */
  leidosMesAnterior: number;
  /** Ese mismo día, «AAAA-MM-DD». */
  diaComparado: string;
  pagosEnLinea: { monto: number; cantidad: number; montoMesAnterior: number };
};

/** Lo que el resumen compara con el mes anterior y los pagos que entraron por Mercado Pago o Flow. */
export async function extraResumen(): Promise<ExtraResumen> {
  const hoy = diaEnChile();
  const mes = hoy.slice(0, 7);
  const [anterior] = ultimosMeses(2, hoy);
  const diasAnterior = new Date(Date.UTC(Number(anterior.slice(0, 4)), Number(anterior.slice(5, 7)), 0)).getUTCDate();
  const diaComparado = `${anterior}-${String(Math.min(Number(hoy.slice(8, 10)), diasAnterior)).padStart(2, "0")}`;
  const cliente = `a.nombre !~* '(demo|prueba)'`;
  const [lecturas, pagos] = await Promise.all([
    leer<{ n: number }>(
      `select count(distinct l."socioId")::int as n from "Lectura" l join "Socio" s on s.id = l."socioId" join "Apr" a on a.id = s."aprId"
       where s.activo and ${cliente} and l.estado::text <> 'RECHAZADA'
         and (l.periodo = '${anterior}' or ${mesDe(`l."createdAt"`)} = '${anterior}') and ${diaDe(`l."createdAt"`)} <= '${diaComparado}'`
    ),
    leer<{ mes: string; monto: number; cantidad: number }>(
      `select ${mesDe("p.fecha")} as mes, coalesce(sum(p.monto), 0)::int as monto, count(*)::int as cantidad
       from "Pago" p join "Socio" s on s.id = p."socioId" join "Apr" a on a.id = s."aprId"
       where ${cliente} and p.medio in ('MERCADO_PAGO', 'FLOW') and ${mesDe("p.fecha")} in ('${mes}', '${anterior}') group by 1`
    ),
  ]);
  const de = (m: string) => pagos.find((f) => f.mes === m);
  return {
    leidosMesAnterior: lecturas[0]?.n ?? 0,
    diaComparado,
    pagosEnLinea: { monto: de(mes)?.monto ?? 0, cantidad: de(mes)?.cantidad ?? 0, montoMesAnterior: de(anterior)?.monto ?? 0 },
  };
}

export type Series = { meses: string[]; socios: number[]; boletas: number[] };

export async function seriesConsola(): Promise<Series> {
  const meses = ultimosMeses(6);
  const desde = meses[0];
  const [altas, boletas] = await Promise.all([
    leer<{ mes: string; n: number }>(`select ${mesDe(`s."createdAt"`)} as mes, count(*)::int as n from "Socio" s join "Apr" a on a.id = s."aprId" where a.nombre !~* '(demo|prueba)' group by 1`),
    leer<{ mes: string; n: number }>(
      `select b.periodo as mes, count(*)::int as n from "Boleta" b join "Socio" s on s.id = b."socioId" join "Apr" a on a.id = s."aprId"
       where b.estado::text <> 'ANULADA' and b.periodo >= '${desde}' and a.nombre !~* '(demo|prueba)' group by 1`
    ),
  ]);
  const de = (filas: { mes: string; n: number }[], mes: string) => filas.find((f) => f.mes === mes)?.n ?? 0;
  return {
    meses,
    // Socios que había al cerrar cada mes (los borrados no se cuentan).
    socios: meses.map((m) => altas.filter((a) => a.mes <= m).reduce((s, a) => s + a.n, 0)),
    boletas: meses.map((m) => de(boletas, m)),
  };
}

export type ConsultaNueva = { id: string; nombre: string; apr: string; mensaje: string | null; fecha: Date };

export async function consultasNuevas(): Promise<ConsultaNueva[]> {
  const filas = await leer<Omit<ConsultaNueva, "fecha"> & { fecha: string }>(
    `select id, nombre, apr, mensaje, ("createdAt" at time zone 'UTC') as fecha from "Consulta" where estado::text = 'NUEVA' order by "createdAt" desc limit 100`
  );
  return filas.map((f) => ({ ...f, fecha: new Date(f.fecha) }));
}

/** Días antes del término en que una prueba gratuita pasa a «por vencer». */
export const DIAS_AVISO_PRUEBA = 3;

export const pruebaPorVencer = (hasta: Date | null) =>
  Boolean(hasta && hasta.getTime() > Date.now() && hasta.getTime() - Date.now() <= DIAS_AVISO_PRUEBA * 86_400_000);

export type Avisos = { comites: number; asistente: number; lecturas: number; consultas: number };

/** Los números del menú. Si la base no responde, el menú se muestra sin ellos (la página ya avisa). */
export async function avisosMenu(): Promise<Avisos> {
  try {
    const [fila] = await leer<Avisos>(
      `select
         (select count(*)::int from "Apr" where "pruebaHasta" > now() at time zone 'UTC'
            and "pruebaHasta" <= (now() at time zone 'UTC') + interval '${DIAS_AVISO_PRUEBA} days') as comites,
         (select count(distinct s."aprId")::int from "Lectura" l join "Socio" s on s.id = l."socioId" where l.estado::text = 'PENDIENTE') as lecturas,
         (select count(*)::int from "Consulta" where estado::text = 'NUEVA') as consultas,
         (select count(*)::int from "AjustePlataforma" where clave like 'ia-comite:%' and valor::jsonb ->> 'pendiente' is not null) as asistente`
    );
    return fila;
  } catch (e) {
    console.error("Consola: no se pudieron leer los avisos:", e);
    return { comites: 0, asistente: 0, lecturas: 0, consultas: 0 };
  }
}
