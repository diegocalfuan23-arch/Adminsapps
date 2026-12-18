import { sql } from "drizzle-orm";
import { dbFacilagua } from "@/lib/db";
import { diaEnChile, ultimosMeses } from "@/lib/tiempo";

/**
 * Lo que muestra «Comités», leído de la base de Facilapr (solo lectura): quién es cada uno, quién del comité entra y
 * cuánto usa la aplicación. Las fechas van como milisegundos para que viajen al navegador sin perder la hora.
 * Un error no se calla: la página lo muestra.
 */

export type GrupoEquipo = "administracion" | "tesorero" | "secretario" | "revisor" | "operador";

/** Una persona con acceso al panel del comité. `pendiente`: se le dio el acceso y nunca entró. */
export type MiembroComite = { nombre: string; cargo: string; grupo: GrupoEquipo; ultimo: number | null; pendiente: boolean };

export type IngresoComite = { quien: string; rol: "admin" | "operador" | "socio"; t: number; disp: string };

export type ComiteDetalle = {
  id: string;
  nombre: string;
  slug: string | null;
  comuna: string | null;
  responsable: string | null;
  cargo: string | null;
  correo: string | null;
  telefono: string | null;
  plan: "BASICO" | "ESTANDAR" | "PREMIUM";
  enPrueba: boolean;
  socios: number;
  /** Socios que han entrado alguna vez al portal. */
  conPortal: number;
  desde: number;
  /** Último ingreso de quien administra; null si nunca. */
  admin: number | null;
  operadores: { ultima: number | null; activos: number; total: number };
  /** Último ingreso de cualquier persona del equipo. */
  ingreso: number | null;
  portal: { ultima: number | null; visitas7: number };
  /** Todas las boletas emitidas (sin las anuladas). */
  boletas: number;
  /** Lo del mes anterior: boletas, lo emitido y lo cobrado. */
  boletasMes: number;
  emitidoMes: number;
  cobradoMes: number;
  /** Cinco semanas desde un lunes; `ingresos` es -1 en un día que aún no llega. */
  uso: { dia: string; ingresos: number; lecturas: number }[];
  historial: IngresoComite[];
  equipo: MiembroComite[];
};

async function leer<T>(consulta: string): Promise<T[]> {
  const r = await dbFacilagua().execute(sql.raw(consulta));
  return r.rows as T[];
}

/** Una columna `timestamp` guardada en UTC, en milisegundos. */
const ms = (columna: string) => `(extract(epoch from (${columna} at time zone 'UTC')) * 1000)::float8`;

/** El día de Chile de una columna `timestamp` guardada en UTC. */
const diaDe = (columna: string) => `to_char((${columna} at time zone 'UTC') at time zone 'America/Santiago', 'YYYY-MM-DD')`;

const reciente = (columna: string) => `${columna} > (now() at time zone 'UTC') - interval '40 days'`;

/** Las cinco semanas que terminan en la actual, de lunes a domingo, como «AAAA-MM-DD». */
function cincoSemanas(hoy: string) {
  const base = Date.parse(`${hoy}T12:00:00Z`);
  const desdeLunes = (new Date(base).getUTCDay() + 6) % 7;
  return Array.from({ length: 35 }, (_, i) => new Date(base + (i - desdeLunes - 28) * 86_400_000).toISOString().slice(0, 10));
}

const GRUPO_DE_ROL: Record<string, GrupoEquipo> = { ADMIN: "administracion", TESORERO: "tesorero", SECRETARIO: "secretario", REVISOR: "revisor", OPERADOR: "operador" };
const CARGO_DE_ROL: Record<string, string> = { TESORERO: "Tesorero", SECRETARIO: "Secretario", REVISOR: "Revisor de cuentas", OPERADOR: "Operador" };

/** «presidente» como «Presidente». */
const mayuscula = (t: string | null) => (t?.trim() ? t.trim().charAt(0).toUpperCase() + t.trim().slice(1) : null);

/** «Chrome · Windows» a partir del texto que manda el navegador. */
function dispositivo(agente: string | null) {
  if (!agente) return "Dispositivo desconocido";
  const navegador = /Edg\//.test(agente) ? "Edge" : /OPR\/|Opera/.test(agente) ? "Opera" : /Firefox\//.test(agente) ? "Firefox" : /Chrome\//.test(agente) ? "Chrome" : /Safari\//.test(agente) ? "Safari" : "Navegador";
  const sistema = /iPhone|iPad/.test(agente) ? "iPhone" : /Android/.test(agente) ? "Android" : /Windows/.test(agente) ? "Windows" : /Mac OS X/.test(agente) ? "Mac" : /Linux/.test(agente) ? "Linux" : "";
  return sistema ? `${navegador} · ${sistema}` : navegador;
}

type FilaBase = {
  id: string;
  nombre: string;
  slug: string | null;
  comuna: string | null;
  plan: ComiteDetalle["plan"];
  prueba: number | null;
  desde: number;
  responsable: string | null;
  cargo: string | null;
  correo: string | null;
  telefono: string | null;
  socios: number;
  boletas: number;
};

export async function comitesDetalle(): Promise<ComiteDetalle[]> {
  const hoy = diaEnChile();
  const dias = cincoSemanas(hoy);
  const mesAnterior = ultimosMeses(2, hoy)[0];
  const ahora = Date.now();
  const hace7 = ahora - 7 * 86_400_000;

  const [base, boletas, equipo, portal, ingresos, sesionesPorDia, lecturasPorDia] = await Promise.all([
    leer<FilaBase>(
      `select a.id, trim(a.nombre) as nombre, a.slug, a.comuna, a.plan::text as plan,
         ${ms(`a."pruebaHasta"`)} as prueba, ${ms(`a."createdAt"`)} as desde,
         u.name as responsable, u.cargo, u.email as correo,
         coalesce(nullif(trim(a.telefono), ''), u.telefono) as telefono,
         (select count(*)::int from "Socio" s where s."aprId" = a.id and s.activo) as socios,
         (select count(*)::int from "Boleta" b join "Socio" s on s.id = b."socioId" where s."aprId" = a.id and b.estado::text <> 'ANULADA') as boletas
       from "Apr" a
       left join lateral (
         select name, cargo, email, telefono from "user" where "aprId" = a.id and rol::text = 'ADMIN' order by "createdAt" limit 1
       ) u on true`
    ),
    leer<{ aprId: string; n: number; emitido: number; cobrado: number }>(
      `select s."aprId" as "aprId", count(*)::int as n,
         coalesce(sum(b."montoTotal"), 0)::float8 as emitido,
         coalesce(sum(least(b."montoPagado", b."montoTotal")), 0)::float8 as cobrado
       from "Boleta" b join "Socio" s on s.id = b."socioId"
       where b.estado::text <> 'ANULADA' and b.periodo = '${mesAnterior}' group by 1`
    ),
    // Las personas con acceso al panel: la última vez que entraron y si alguna vez lo hicieron.
    leer<{ aprId: string; nombre: string | null; cargo: string | null; rol: string; ultimo: number | null; sesiones: number }>(
      `select p."aprId" as "aprId", p.name as nombre, p.cargo, p.rol::text as rol,
         ${ms(`max(se."updatedAt")`)} as ultimo, count(se.id)::int as sesiones
       from "user" p left join session se on se."userId" = p.id
       where p."aprId" is not null and p.rol::text in ('ADMIN', 'TESORERO', 'SECRETARIO', 'REVISOR', 'OPERADOR')
       group by p.id order by p."createdAt"`
    ),
    leer<{ aprId: string; usan: number; visitas7: number; ultima: number | null }>(
      `select p."aprId" as "aprId", count(distinct p.id)::int as usan,
         count(*) filter (where se."updatedAt" > (now() at time zone 'UTC') - interval '7 days')::int as visitas7,
         ${ms(`max(se."updatedAt")`)} as ultima
       from session se join "user" p on p.id = se."userId"
       where p.rol::text = 'SOCIO' and p."aprId" is not null group by 1`
    ),
    leer<{ aprId: string; quien: string | null; rol: string; t: number; agente: string | null }>(
      `select "aprId", quien, rol, t, agente from (
         select p."aprId" as "aprId", p.name as quien, p.rol::text as rol, ${ms(`se."updatedAt"`)} as t, se."userAgent" as agente,
           row_number() over (partition by p."aprId" order by se."updatedAt" desc) as pos
         from session se join "user" p on p.id = se."userId" where p."aprId" is not null
       ) x where pos <= 6 order by t desc`
    ),
    // Los ingresos de cada día: sesiones del equipo que se abrieron o se usaron ese día, contadas una vez.
    leer<{ aprId: string; dia: string; n: number }>(
      `select "aprId", dia, count(distinct sid)::int as n from (
         select p."aprId", se.id as sid, ${diaDe(`se."createdAt"`)} as dia from session se join "user" p on p.id = se."userId"
           where p.rol::text <> 'SOCIO' and ${reciente(`se."createdAt"`)}
         union
         select p."aprId", se.id, ${diaDe(`se."updatedAt"`)} from session se join "user" p on p.id = se."userId"
           where p.rol::text <> 'SOCIO' and ${reciente(`se."updatedAt"`)}
       ) t where "aprId" is not null group by 1, 2`
    ),
    leer<{ aprId: string; dia: string; n: number }>(
      `select s."aprId" as "aprId", ${diaDe(`x."createdAt"`)} as dia, count(*)::int as n
       from "Lectura" x join "Socio" s on s.id = x."socioId" where ${reciente(`x."createdAt"`)} group by 1, 2`
    ),
  ]);

  const boletasDe = new Map(boletas.map((b) => [b.aprId, b]));
  const portalDe = new Map(portal.map((p) => [p.aprId, p]));
  const sesiones = new Map(sesionesPorDia.map((u) => [`${u.aprId}|${u.dia}`, u.n]));
  const lecturas = new Map(lecturasPorDia.map((u) => [`${u.aprId}|${u.dia}`, u.n]));

  const comites = base.map((f) => {
    const gente = equipo.filter((e) => e.aprId === f.id);
    const miembros: MiembroComite[] = gente.map((e) => ({
      nombre: e.nombre?.trim() || "Sin nombre",
      cargo: e.rol === "ADMIN" ? (mayuscula(e.cargo) ?? "Administración") : (CARGO_DE_ROL[e.rol] ?? e.rol),
      grupo: GRUPO_DE_ROL[e.rol],
      ultimo: e.ultimo,
      pendiente: e.sesiones === 0,
    }));
    const admins = gente.filter((e) => e.rol === "ADMIN");
    const ops = gente.filter((e) => e.rol === "OPERADOR");
    const masReciente = (xs: { ultimo: number | null }[]) => xs.reduce<number | null>((m, x) => (x.ultimo !== null && (m === null || x.ultimo > m) ? x.ultimo : m), null);
    const b = boletasDe.get(f.id);
    const p = portalDe.get(f.id);

    return {
      id: f.id,
      nombre: f.nombre,
      slug: f.slug,
      comuna: f.comuna,
      responsable: f.responsable,
      cargo: mayuscula(f.cargo),
      correo: f.correo,
      telefono: f.telefono,
      plan: f.plan,
      enPrueba: f.prueba !== null && f.prueba > ahora,
      socios: f.socios,
      conPortal: p?.usan ?? 0,
      desde: f.desde,
      admin: masReciente(admins),
      operadores: { ultima: masReciente(ops), activos: ops.filter((o) => o.ultimo !== null && o.ultimo >= hace7).length, total: ops.length },
      ingreso: masReciente(gente),
      portal: { ultima: p?.ultima ?? null, visitas7: p?.visitas7 ?? 0 },
      boletas: f.boletas,
      boletasMes: b?.n ?? 0,
      emitidoMes: Math.round(b?.emitido ?? 0),
      cobradoMes: Math.round(b?.cobrado ?? 0),
      uso: dias.map((d) => ({ dia: d, ingresos: d > hoy ? -1 : (sesiones.get(`${f.id}|${d}`) ?? 0), lecturas: lecturas.get(`${f.id}|${d}`) ?? 0 })),
      historial: ingresos
        .filter((i) => i.aprId === f.id)
        .map((i) => ({ quien: i.quien?.trim() || "Sin nombre", rol: (i.rol === "SOCIO" ? "socio" : i.rol === "OPERADOR" ? "operador" : "admin") as IngresoComite["rol"], t: i.t, disp: dispositivo(i.agente) })),
      equipo: miembros,
    } satisfies ComiteDetalle;
  });

  return comites;
}
