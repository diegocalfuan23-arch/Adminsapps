import { sql } from "drizzle-orm";
import { dbFacilagua } from "@/lib/db";
import { hace } from "@/lib/tiempo";
import type { Actividad, Cifras, Panorama, Periodo } from "@/lib/asistente-comun";

/** Las cifras de «Asistente», leídas de las conversaciones de Facilapr (solo lectura). */

async function leer<T>(consulta: string): Promise<T[]> {
  const r = await dbFacilagua().execute(sql.raw(consulta));
  return r.rows as T[];
}

/** El inicio de un día de Chile (hoy menos `dias`), como `timestamp` UTC: así guarda Facilapr las fechas. */
const inicioDia = (dias: string) =>
  `(((date_trunc('day', now() at time zone 'America/Santiago') - make_interval(days => ${dias})) at time zone 'America/Santiago') at time zone 'UTC')`;

/**
 * `v`: cada periodo y el anterior, cortado a la misma hora para comparar parejo.
 * `m`: cada mensaje con el que venía justo antes en la misma conversación.
 */
const BASE = `with p(periodo, dias) as (values ('hoy', 1), ('7', 7), ('30', 30)),
v as (
  select periodo, tramo,
    ${inicioDia("dias - 1 + dias * tramo")} as desde,
    (now() at time zone 'UTC') - make_interval(days => dias * tramo) as hasta
  from p cross join (values (0), (1)) t(tramo)
),
m as (
  select "socioId", remitente::text as remitente, canal, "requiereHumano" as humano, "createdAt" as fecha, contenido,
    lag(remitente::text) over w as antes, lag(canal) over w as "antesCanal", lag("createdAt") over w as "antesFecha", lag(contenido) over w as "antesTexto"
  from "MensajeSocio"
  where "createdAt" >= (now() at time zone 'UTC') - interval '62 days'
  window w as (partition by "socioId" order by "createdAt")
)`;

const TEMA = `case
  when contenido ~* 'repact|deud|debo|saldo|atrasad' then 'Saldo y deuda'
  when contenido ~* 'cort[eéaó]|reposici|reconex|sin agua' then 'Cortes y reposición'
  when contenido ~* 'boleta|recibo' then 'Boletas'
  when contenido ~* 'pag[aoué]|transfer|comprobante' then 'Pagos'
  when contenido ~* 'lectura|medidor|consumo' then 'Lecturas'
  when contenido ~* 'subsidio' then 'Subsidios'
end`;

const CANAL = (c: string | null) => (c === "WHATSAPP" ? "WhatsApp" : "el portal");

export async function panoramaAsistente(): Promise<Panorama> {
  const [cifras, tiempos, temas, repactar, canales, ajustaron, resueltas, derivada, documento, edicion] = await Promise.all([
    leer<{ periodo: Periodo; tramo: number; atendidos: number; whatsapp: number; resueltos: number; derivados: number }>(
      `${BASE},
       s as (
         select v.periodo, v.tramo, m."socioId",
           bool_or(m.remitente = 'SOCIO') as escribio,
           bool_or(m.remitente = 'SOCIO' and m.canal = 'WHATSAPP') as wsp,
           bool_or(m.remitente = 'IA') as ia,
           bool_or(m.remitente = 'IA' and m.humano) as derivado
         from v join m on m.fecha >= v.desde and m.fecha < v.hasta
         group by 1, 2, 3
       )
       select periodo, tramo,
         count(*) filter (where escribio)::int as atendidos,
         count(*) filter (where escribio and wsp)::int as whatsapp,
         count(*) filter (where escribio and ia and not derivado)::int as resueltos,
         count(*) filter (where derivado)::int as derivados
       from s group by 1, 2`
    ),
    leer<{ periodo: Periodo; tramo: number; segundos: number }>(
      `${BASE}
       select v.periodo, v.tramo, percentile_cont(0.5) within group (order by extract(epoch from (m.fecha - m."antesFecha")))::float as segundos
       from v join m on m.fecha >= v.desde and m.fecha < v.hasta
       where m.remitente = 'IA' and m.antes = 'SOCIO' and m.fecha - m."antesFecha" < interval '1 hour'
       group by 1, 2`
    ),
    leer<{ periodo: Periodo; tema: string | null; n: number }>(
      `${BASE}
       select v.periodo, ${TEMA} as tema, count(*)::int as n
       from v join m on m.fecha >= v.desde and m.fecha < v.hasta
       where v.tramo = 0 and m.remitente = 'SOCIO'
       group by 1, 2 order by 3 desc`
    ),
    leer<{ periodo: Periodo; n: number }>(
      `${BASE}
       select v.periodo, count(distinct m."socioId")::int as n
       from v join m on m.fecha >= v.desde and m.fecha < v.hasta
       where v.tramo = 0 and m.remitente = 'IA' and m.humano and m."antesTexto" ~* 'repact|en cuotas|convenio'
       group by 1`
    ),
    leer<{ nombre: string; whatsapp: boolean; portal: boolean }>(
      `select trim(a.nombre) as nombre, (w.id is not null) as whatsapp, (a.plan::text in ('ESTANDAR', 'PREMIUM')) as portal
       from "Apr" a left join "WhatsappConexion" w on w."aprId" = a.id and w.estado = 'CONECTADA'
       order by a.nombre`
    ),
    leer<{ n: number }>(
      `select count(*)::int as n from "AjustePlataforma"
       where clave like 'ia-comite:%' and valor::jsonb ->> 'autor' <> 'Facilapr'
         and (valor::jsonb ->> 'editado')::timestamptz >= ${inicioDia("0")} at time zone 'UTC'`
    ),
    leer<{ canal: string | null; n: number; fecha: string }>(
      `${BASE}
       select "antesCanal" as canal, count(*)::int as n, (max(fecha) at time zone 'UTC') as fecha
       from m where remitente = 'IA' and not humano and antes = 'SOCIO' and fecha >= ${inicioDia("0")}
       group by 1`
    ),
    leer<{ comite: string; canal: string | null; fecha: string }>(
      `select trim(a.nombre) as comite, m.canal, (m."createdAt" at time zone 'UTC') as fecha
       from "MensajeSocio" m join "Socio" s on s.id = m."socioId" join "Apr" a on a.id = s."aprId"
       where m.remitente::text = 'IA' and m."requiereHumano" order by m."createdAt" desc limit 1`
    ),
    leer<{ titulo: string; comite: string | null; fecha: string }>(
      `select d.valor::jsonb ->> 'titulo' as titulo, trim(a.nombre) as comite, (d."updatedAt" at time zone 'UTC') as fecha
       from "AjustePlataforma" d left join "Apr" a on a.id = d.valor::jsonb ->> 'aprId'
       where d.clave like 'doc:%' order by d."updatedAt" desc limit 1`
    ),
    leer<{ comite: string; fecha: string }>(
      `select trim(a.nombre) as comite, (r.valor::jsonb ->> 'editado')::timestamptz as fecha
       from "AjustePlataforma" r join "Apr" a on r.clave = 'ia-comite:' || a.id
       where r.valor::jsonb ->> 'autor' <> 'Facilapr' order by 2 desc limit 1`
    ),
  ]);

  const de = (periodo: Periodo, tramo: number): Cifras => {
    const c = cifras.find((f) => f.periodo === periodo && f.tramo === tramo);
    return {
      atendidos: c?.atendidos ?? 0,
      whatsapp: c?.whatsapp ?? 0,
      resueltos: c?.resueltos ?? 0,
      derivados: c?.derivados ?? 0,
      respuesta: tiempos.find((f) => f.periodo === periodo && f.tramo === tramo)?.segundos ?? null,
    };
  };

  const delPeriodo = (periodo: Periodo) => {
    const filas = temas.filter((f) => f.periodo === periodo);
    const total = filas.reduce((s, f) => s + f.n, 0);
    return {
      actual: de(periodo, 0),
      anterior: de(periodo, 1),
      temas: filas.flatMap((f) => (f.tema ? [{ tema: f.tema, pct: Math.round((f.n / total) * 100) }] : [])).slice(0, 4),
      repactar: repactar.find((f) => f.periodo === periodo)?.n ?? 0,
    };
  };

  const actividad: (Omit<Actividad, "hace"> & { fecha: Date })[] = [
    ...resueltas.map((f) => ({
      tipo: "resuelta" as const,
      texto: `Resolvió ${f.n} ${f.n === 1 ? "consulta" : "consultas"} en ${CANAL(f.canal)}`,
      fecha: new Date(f.fecha),
    })),
    ...derivada.map((f) => ({ tipo: "derivada" as const, texto: `Un socio de ${f.comite} pasó a la directiva por ${CANAL(f.canal)}`, fecha: new Date(f.fecha) })),
    ...documento.map((f) => ({ tipo: "documento" as const, texto: `Se agregó «${f.titulo}» a ${f.comite ?? "todos los comités"}`, fecha: new Date(f.fecha) })),
    ...edicion.map((f) => ({ tipo: "indicaciones" as const, texto: `${f.comite} cambió sus indicaciones`, fecha: new Date(f.fecha) })),
  ];

  return {
    periodos: { hoy: delPeriodo("hoy"), "7": delPeriodo("7"), "30": delPeriodo("30") },
    canales: {
      comites: canales.length,
      conWhatsapp: canales.filter((c) => c.whatsapp).length,
      conPortal: canales.filter((c) => c.portal).length,
      sinWhatsapp: canales.filter((c) => c.portal && !c.whatsapp).map((c) => c.nombre),
    },
    ajustaronHoy: ajustaron[0]?.n ?? 0,
    actividad: actividad
      .sort((a, b) => b.fecha.getTime() - a.fecha.getTime())
      .slice(0, 3)
      .map(({ fecha, ...a }) => ({ ...a, hace: hace(fecha) })),
  };
}
