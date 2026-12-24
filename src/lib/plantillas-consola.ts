import { sql } from "drizzle-orm";
import { dbFacilagua } from "@/lib/db";
import { diaEnChile } from "@/lib/tiempo";

/** El uso real de las plantillas: cuántos mensajes automáticos salieron, por plantilla, comité y día (de la base de Facilapr, solo lectura). */

/** Un día de envíos de una plantilla para un comité. Entregados incluye los leídos. */
export type FilaUso = { plantilla: string; aprId: string; dia: string; enviados: number; entregados: number; leidos: number; fallidos: number };

/** `cuota` es lo que incluye su plan al mes; 0 mientras está en la prueba gratis, que no manda mensajes automáticos. */
export type ComiteUso = {
  id: string;
  nombre: string;
  cuota: number;
  /** BASICO, ESTANDAR o PREMIUM. */
  plan: string;
  /** Mensajes de recargas que le quedan, sumados a su cuota. */
  extra: number;
  /** En la prueba gratis no se mandan mensajes automáticos: no se recarga. */
  prueba: boolean;
};

export type DatosUso = {
  /** Los últimos 60 días, el último es hoy (hora de Chile): el periodo y el anterior para comparar. */
  dias: string[];
  filas: FilaUso[];
  comites: ComiteUso[];
};

/** Lo que incluye cada plan al mes (lo define Facilapr en whatsapp-cupo-comun.ts). */
const CUOTA_POR_PLAN: Record<string, number> = { BASICO: 150, ESTANDAR: 300, PREMIUM: 1000 };

const DIAS = 60;

function diasHasta(hoy: string) {
  const fin = Date.UTC(Number(hoy.slice(0, 4)), Number(hoy.slice(5, 7)) - 1, Number(hoy.slice(8, 10)));
  return Array.from({ length: DIAS }, (_, k) => new Date(fin - (DIAS - 1 - k) * 86_400_000).toISOString().slice(0, 10));
}

export async function usoPlantillas(): Promise<DatosUso> {
  const db = dbFacilagua();
  const dias = diasHasta(diaEnChile());
  const [filas, comites, recargas, previos] = await Promise.all([
    db.execute(
      sql.raw(`select m."plantilla", m."aprId",
          to_char((m."createdAt" at time zone 'UTC') at time zone 'America/Santiago', 'YYYY-MM-DD') as dia,
          count(*)::int as enviados,
          count(*) filter (where m.estado in ('ENTREGADO', 'LEIDO'))::int as entregados,
          count(*) filter (where m.estado = 'LEIDO')::int as leidos,
          count(*) filter (where m.estado = 'FALLIDO')::int as fallidos
        from "MensajeWhatsApp" m
        where m."createdAt" >= (now() at time zone 'UTC') - interval '62 days'
        group by 1, 2, 3`)
    ),
    db.execute(sql.raw(`select id, nombre, plan::text as plan, ("pruebaHasta" > now() at time zone 'UTC') as prueba from "Apr" order by nombre`)),
    // Las recargas son opcionales: sin la tabla todavía, nadie tiene extra.
    db.execute(sql.raw(`select "aprId", sum(cantidad)::int as n from "RecargaWhatsapp" group by 1`)).catch(() => ({ rows: [] })),
    // Lo que cada comité pasó de su tope en meses anteriores ya se descontó de sus recargas.
    db
      .execute(
        sql.raw(`select m."aprId", count(*)::int as n
          from "MensajeWhatsApp" m
          where m.estado <> 'FALLIDO'
            and m."aprId" in (select "aprId" from "RecargaWhatsapp")
            and m."createdAt" < (date_trunc('month', now() at time zone 'America/Santiago') at time zone 'America/Santiago') at time zone 'UTC'
          group by m."aprId", date_trunc('month', m."createdAt" at time zone 'America/Santiago')`)
      )
      .catch(() => ({ rows: [] })),
  ]);
  const comprado = new Map((recargas.rows as { aprId: string; n: number }[]).map((r) => [r.aprId, Number(r.n)]));
  const meses = previos.rows as { aprId: string; n: number }[];
  const primero = dias[0];
  return {
    dias,
    filas: (filas.rows as FilaUso[]).filter((f) => f.dia >= primero),
    comites: (comites.rows as { id: string; nombre: string; plan: string; prueba: boolean }[]).map((c) => {
      const base = CUOTA_POR_PLAN[c.plan] ?? CUOTA_POR_PLAN.BASICO;
      const gastado = meses.filter((m) => m.aprId === c.id).reduce((t, m) => t + Math.max(0, Number(m.n) - base), 0);
      return {
        id: c.id,
        nombre: c.nombre,
        cuota: c.prueba ? 0 : base,
        plan: c.plan,
        extra: c.prueba ? 0 : Math.max(0, (comprado.get(c.id) ?? 0) - gastado),
        prueba: !!c.prueba,
      };
    }),
  };
}
