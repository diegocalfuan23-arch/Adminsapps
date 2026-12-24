import { sql } from "drizzle-orm";
import { dbFacilagua } from "@/lib/db";
import { diaEnChile } from "@/lib/tiempo";

/** El uso real de las plantillas: cuántos mensajes automáticos salieron, por plantilla, comité y día (de la base de Facilapr, solo lectura). */

/** Un día de envíos de una plantilla para un comité. Entregados incluye los leídos. */
export type FilaUso = { plantilla: string; aprId: string; dia: string; enviados: number; entregados: number; leidos: number; fallidos: number };

/** `cuota` es lo que incluye su plan al mes; 0 mientras está en la prueba gratis, que no manda mensajes automáticos. */
export type ComiteUso = { id: string; nombre: string; cuota: number };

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
  const [filas, comites] = await Promise.all([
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
  ]);
  const primero = dias[0];
  return {
    dias,
    filas: (filas.rows as FilaUso[]).filter((f) => f.dia >= primero),
    comites: (comites.rows as { id: string; nombre: string; plan: string; prueba: boolean }[]).map((c) => ({
      id: c.id,
      nombre: c.nombre,
      cuota: c.prueba ? 0 : (CUOTA_POR_PLAN[c.plan] ?? CUOTA_POR_PLAN.BASICO),
    })),
  };
}
