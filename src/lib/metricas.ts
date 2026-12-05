import { sql } from "drizzle-orm";
import { dbFacilagua, dbMecanicoapp } from "@/lib/db";

/**
 * Consultas contra las bases de los productos.
 *
 * Van en SQL crudo a propósito: replicar aquí los schemas de Drizzle de cada
 * app significaría mantener tres copias sincronizadas a mano. El panel solo
 * lee, así que basta con conocer los nombres de tabla y columna.
 *
 * Toda consulta puede fallar (base caída, tabla renombrada en el producto);
 * por eso cada métrica devuelve `null` en vez de tirar la página abajo.
 */

export type Metrica = {
  etiqueta: string;
  valor: number | null;
  detalle?: string;
};

export type MetricasProducto = {
  producto: string;
  error: string | null;
  metricas: Metrica[];
};

async function contar(
  base: () => ReturnType<typeof dbFacilagua>,
  consulta: string
): Promise<number | null> {
  try {
    const r = await base().execute(sql.raw(consulta));
    const fila = r.rows[0] as { n: string | number } | undefined;
    return fila ? Number(fila.n) : 0;
  } catch {
    return null;
  }
}

export async function metricasFacilagua(): Promise<MetricasProducto> {
  try {
    const [comites, socios, boletas, consultas, pendientes, lecturas] =
      await Promise.all([
        contar(dbFacilagua, `select count(*)::int as n from "Apr"`),
        contar(dbFacilagua, `select count(*)::int as n from "Socio"`),
        contar(dbFacilagua, `select count(*)::int as n from "Boleta"`),
        contar(dbFacilagua, `select count(*)::int as n from "Consulta"`),
        contar(
          dbFacilagua,
          `select count(*)::int as n from "Consulta" where estado = 'NUEVA'`
        ),
        contar(
          dbFacilagua,
          `select count(*)::int as n from "Lectura" where estado = 'PENDIENTE'`
        ),
      ]);

    return {
      producto: "Facilapr",
      error: null,
      metricas: [
        { etiqueta: "Comités", valor: comites },
        { etiqueta: "Socios", valor: socios },
        { etiqueta: "Boletas", valor: boletas },
        {
          etiqueta: "Consultas",
          valor: consultas,
          detalle:
            pendientes && pendientes > 0 ? `${pendientes} sin responder` : undefined,
        },
        {
          etiqueta: "Lecturas por aprobar",
          valor: lecturas,
        },
      ],
    };
  } catch (e) {
    return {
      producto: "Facilapr",
      error: (e as Error).message,
      metricas: [],
    };
  }
}

export async function metricasMecanicoapp(): Promise<MetricasProducto> {
  try {
    // En mecanicoapp el taller ES el usuario: no hay tabla de talleres aparte.
    const [talleres, clientes, vehiculos, trabajos, fiados] = await Promise.all([
      contar(dbMecanicoapp, `select count(*)::int as n from "user"`),
      contar(dbMecanicoapp, `select count(*)::int as n from cliente`),
      contar(dbMecanicoapp, `select count(*)::int as n from vehiculo`),
      contar(dbMecanicoapp, `select count(*)::int as n from trabajo`),
      contar(
        dbMecanicoapp,
        `select count(*)::int as n from trabajo where estado_pago in ('fiado','abonado')`
      ),
    ]);

    return {
      producto: "mecanicoapp",
      error: null,
      metricas: [
        { etiqueta: "Talleres", valor: talleres },
        { etiqueta: "Clientes", valor: clientes },
        { etiqueta: "Vehículos", valor: vehiculos },
        {
          etiqueta: "Órdenes de trabajo",
          valor: trabajos,
          detalle: fiados && fiados > 0 ? `${fiados} por cobrar` : undefined,
        },
      ],
    };
  } catch (e) {
    return {
      producto: "mecanicoapp",
      error: (e as Error).message,
      metricas: [],
    };
  }
}

/**
 * El detalle de cada cuenta: quién es, cuándo se registró y si sigue
 * activa. Los conteos totales no dicen si alguien está usando el
 * producto o solo se registró y lo abandonó.
 */
export type Cuenta = {
  id: string;
  nombre: string;
  /** Correo de quien administra la cuenta (la directiva, el taller). */
  correo: string | null;
  registrada: Date;
  /** Última señal de vida: lo más reciente que hizo en el producto. */
  ultimaActividad: Date | null;
  activo: boolean;
  detalle: string;
  /** Solo mecanicoapp por ahora: prueba · taller · serviteca · empresarial. */
  plan?: string;
  /** Plan de un comité de Facilapr: BASICO · ESTANDAR · PREMIUM. */
  planComite?: string;
  /** Solo Facilapr: hasta cuándo dura su prueba gratuita (null si no está en prueba). */
  pruebaHasta?: Date | null;
  /** Solo Facilapr: la última vez que entró quien administra el comité (null si nunca entró). */
  ultimoIngreso?: Date | null;
  /** Solo Facilapr: quien administra el comité, con su cargo (como lo escribió al registrarse). */
  responsable?: string | null;
  /** Solo Facilapr: el teléfono del comité, si lo completó en Configuración. */
  telefono?: string | null;
};

async function filas<T>(
  base: () => ReturnType<typeof dbFacilagua>,
  consulta: string
): Promise<T[]> {
  try {
    const r = await base().execute(sql.raw(consulta));
    return r.rows as T[];
  } catch {
    return [];
  }
}

export type LecturasComite = {
  id: string;
  nombre: string;
  total: number;
  pendientes: number;
  ultimos30: number;
  ultima: Date | null;
};

/** Cuántas lecturas tiene cada comité, y cuántas esperan aprobación. */
export async function lecturasPorComite(): Promise<LecturasComite[]> {
  const rows = await filas<{
    id: string;
    nombre: string;
    total: number;
    pendientes: number;
    ultimos30: number;
    ultima: string | null;
  }>(
    dbFacilagua,
    `select a.id, a.nombre,
       count(l.id)::int as total,
       (count(l.id) filter (where l.estado = 'PENDIENTE'))::int as pendientes,
       (count(l.id) filter (where l."createdAt" > now() - interval '30 days'))::int as ultimos30,
       max(l."createdAt") as ultima
     from "Apr" a
     left join "Socio" s on s."aprId" = a.id
     left join "Lectura" l on l."socioId" = s.id
     group by a.id, a.nombre
     order by pendientes desc, ultima desc nulls last, a.nombre`
  );

  return rows.map((r) => ({ ...r, ultima: r.ultima ? new Date(r.ultima) : null }));
}

/** Los comités de Facilapr, del más activo al más dormido. */
export async function cuentasFacilagua(): Promise<Cuenta[]> {
  const rows = await filas<{
    id: string;
    nombre: string;
    comuna: string | null;
    plan: string;
    correo: string | null;
    responsable: string | null;
    telefono: string | null;
    prueba_hasta: string | null;
    ultimo_ingreso: string | null;
    registrada: string;
    activo: boolean;
    socios: number;
    boletas: number;
    ultima: string | null;
  }>(
    dbFacilagua,
    `select a.id, a.nombre, a.comuna, a.plan::text as plan, (a."createdAt" at time zone 'UTC') as registrada, a.activo,
       (select u.email from "user" u
          where u."aprId" = a.id and u.rol = 'ADMIN'
          order by u."createdAt" asc limit 1) as correo,
       (select u.name || ' · ' || u.cargo from "user" u
          where u."aprId" = a.id and u.rol = 'ADMIN'
          order by u."createdAt" asc limit 1) as responsable,
       a.telefono as telefono,
       a."pruebaHasta" as prueba_hasta,
       (select (max(se."updatedAt") at time zone 'UTC') from session se
          join "user" u on u.id = se."userId"
          where u."aprId" = a.id and u.rol = 'ADMIN') as ultimo_ingreso,
       (select count(*)::int from "Socio" s where s."aprId" = a.id) as socios,
       (select count(*)::int from "Boleta" b
          join "Socio" s on s.id = b."socioId" where s."aprId" = a.id) as boletas,
       (greatest(
         (select max(b."createdAt") from "Boleta" b
            join "Socio" s on s.id = b."socioId" where s."aprId" = a.id),
         (select max(l."createdAt") from "Lectura" l
            join "Socio" s on s.id = l."socioId" where s."aprId" = a.id),
         (select max(s."createdAt") from "Socio" s where s."aprId" = a.id),
         -- Un ingreso también es actividad: un comité que entró pero aun no
         -- carga datos no es lo mismo que uno que nunca abrió la app.
         (select max(se."updatedAt") from session se
            join "user" u on u.id = se."userId" where u."aprId" = a.id)
       ) at time zone 'UTC') as ultima
     from "Apr" a
     order by ultima desc nulls last, a."createdAt" desc`
  );

  return rows.map((r) => ({
    id: r.id,
    nombre: r.nombre,
    correo: r.correo,
    registrada: new Date(r.registrada),
    ultimaActividad: r.ultima ? new Date(r.ultima) : null,
    activo: r.activo,
    planComite: r.plan,
    pruebaHasta: r.prueba_hasta ? new Date(r.prueba_hasta) : null,
    ultimoIngreso: r.ultimo_ingreso ? new Date(r.ultimo_ingreso) : null,
    responsable: r.responsable,
    telefono: r.telefono,
    detalle: [
      r.comuna,
      `${r.socios} ${r.socios === 1 ? "socio" : "socios"}`,
      `${r.boletas} ${r.boletas === 1 ? "boleta" : "boletas"}`,
    ]
      .filter(Boolean)
      .join(" · "),
  }));
}

/**
 * Precio por millón de tokens, en USD, de los modelos que usa Facilapr.
 * Hay que actualizarlos a mano si cambian: no existe un endpoint de
 * Anthropic/OpenAI que los entregue.
 *
 * Fuente: precios publicados en anthropic.com/pricing y openai.com/pricing,
 * revisados 2026-08. "ninguno" (respuesta enlatada, sin proveedor) es $0.
 */
const PRECIO_POR_MILLON_USD: Record<string, { entrada: number; salida: number }> = {
  "claude-haiku-4-5": { entrada: 1, salida: 5 },
  "claude-opus-5": { entrada: 5, salida: 25 },
  "gpt-4o-mini": { entrada: 0.15, salida: 0.6 },
  ninguno: { entrada: 0, salida: 0 },
};

export type CostoIaProducto = {
  producto: string;
  error: string | null;
  totalUsd: number | null;
  llamadas: number | null;
  porOrigen: { origen: string; llamadas: number; usd: number }[];
  porComite: { aprId: string | null; nombre: string; usd: number }[];
};

/**
 * Costo de IA de Facilapr en los últimos 30 días, calculado desde tokens
 * reales (tabla UsoIA) — no desde `max_tokens`, que es solo el tope pedido,
 * nunca lo que se gastó.
 */
export async function costoIaFacilagua(): Promise<CostoIaProducto> {
  try {
    const filasUso = await filas<{
      origen: string;
      aprId: string | null;
      nombreComite: string | null;
      modelo: string;
      tokensEntrada: number;
      tokensSalida: number;
    }>(
      dbFacilagua,
      `select u.origen, u."aprId", a.nombre as "nombreComite", u.modelo,
         u."tokensEntrada", u."tokensSalida"
       from "UsoIA" u
       left join "Apr" a on a.id = u."aprId"
       where u."createdAt" > now() - interval '30 days'`
    );

    let totalUsd = 0;
    const porOrigenMap = new Map<string, { llamadas: number; usd: number }>();
    const porComiteMap = new Map<
      string,
      { aprId: string | null; nombre: string; usd: number }
    >();

    for (const f of filasUso) {
      const precio = PRECIO_POR_MILLON_USD[f.modelo];
      // Modelo desconocido (ej. se cambió el nombre en el código y no se
      // actualizó esta tabla): no se inventa un precio, se cuenta aparte.
      const usd = precio
        ? (f.tokensEntrada * precio.entrada + f.tokensSalida * precio.salida) /
          1_000_000
        : 0;
      totalUsd += usd;

      const origen = porOrigenMap.get(f.origen) ?? { llamadas: 0, usd: 0 };
      origen.llamadas += 1;
      origen.usd += usd;
      porOrigenMap.set(f.origen, origen);

      const claveComite = f.aprId ?? "sin-comite";
      const comite = porComiteMap.get(claveComite) ?? {
        aprId: f.aprId,
        nombre: f.nombreComite ?? "Landing (sin comité)",
        usd: 0,
      };
      comite.usd += usd;
      porComiteMap.set(claveComite, comite);
    }

    return {
      producto: "Facilapr",
      error: null,
      totalUsd,
      llamadas: filasUso.length,
      porOrigen: [...porOrigenMap.entries()]
        .map(([origen, v]) => ({ origen, ...v }))
        .sort((a, b) => b.usd - a.usd),
      porComite: [...porComiteMap.values()]
        .sort((a, b) => b.usd - a.usd)
        .slice(0, 10),
    };
  } catch (e) {
    return {
      producto: "Facilapr",
      error: (e as Error).message,
      totalUsd: null,
      llamadas: null,
      porOrigen: [],
      porComite: [],
    };
  }
}

/** Los talleres de mecanicoapp. El taller ES el usuario. */
export async function cuentasMecanicoapp(): Promise<Cuenta[]> {
  const rows = await filas<{
    id: string;
    nombre: string;
    email: string;
    registrada: string;
    vehiculos: number;
    trabajos: number;
    ultima: string | null;
    plan: string;
  }>(
    dbMecanicoapp,
    `select u.id, coalesce(u.taller, u.name) as nombre, u.email,
       u.created_at as registrada, u.plan,
       (select count(*)::int from vehiculo v where v.taller_id = u.id) as vehiculos,
       (select count(*)::int from trabajo t where t.taller_id = u.id) as trabajos,
       greatest(
         (select max(t.updated_at) from trabajo t where t.taller_id = u.id),
         (select max(v.created_at) from vehiculo v where v.taller_id = u.id)
       ) as ultima
     from "user" u
     order by ultima desc nulls last, u.created_at desc`
  );

  return rows.map((r) => ({
    id: r.id,
    nombre: r.nombre,
    correo: r.email,
    registrada: new Date(r.registrada),
    ultimaActividad: r.ultima ? new Date(r.ultima) : null,
    // mecanicoapp no tiene cuentas desactivadas todavía
    activo: true,
    plan: r.plan,
    detalle: [
      `${r.vehiculos} ${r.vehiculos === 1 ? "vehículo" : "vehículos"}`,
      `${r.trabajos} ${r.trabajos === 1 ? "orden" : "órdenes"}`,
    ].join(" · "),
  }));
}

/**
 * Consulta desde el formulario público de facilapr.cl. No pertenece a
 * ningún comité — quien escribe todavía evalúa contratar — así que vive
 * acá, en el panel del dueño, y no dentro del panel multi-tenant de
 * FacilAgua.
 */
export type ConsultaFacilagua = {
  id: string;
  nombre: string;
  apr: string;
  contacto: string;
  /** Teléfono aparte del correo (E.164); null en las consultas anteriores al 04-12-2026. */
  telefono: string | null;
  mensaje: string | null;
  origen: string | null;
  estado: "NUEVA" | "RESPONDIDA" | "DESCARTADA";
  /** Historial de lo hecho con la consulta (respondida, descartada…), con fechas. */
  notas: string | null;
  /** Ya hay un comité en Facilapr con el mismo nombre que escribió: pasó a ser cliente. */
  esComite: boolean;
  createdAt: Date;
};

export async function consultasFacilagua(): Promise<ConsultaFacilagua[]> {
  const rows = await filas<{
    id: string;
    nombre: string;
    apr: string;
    contacto: string;
    telefono: string | null;
    mensaje: string | null;
    origen: string | null;
    estado: "NUEVA" | "RESPONDIDA" | "DESCARTADA";
    notas: string | null;
    esComite: boolean;
    createdAt: string;
  }>(
    dbFacilagua,
    // to_jsonb: la columna telefono puede no existir todavía en la base; así la consulta no falla.
    `select id, nombre, apr, contacto, to_jsonb(c)->>'telefono' as telefono, mensaje, origen, estado, notas,
       exists (select 1 from "Apr" a where lower(trim(a.nombre)) = lower(trim(c.apr))) as "esComite",
       "createdAt"
     from "Consulta" c
     order by "createdAt" desc
     limit 100`
  );

  return rows.map((r) => ({ ...r, createdAt: new Date(r.createdAt) }));
}

export type DireccionComite = {
  id: string;
  nombre: string;
  /** Lo que va en la dirección del comité; null mientras no se haya definido. */
  slug: string | null;
  plan: string;
  /** Socios que ya crearon su cuenta en el portal. */
  conCuenta: number;
};

/** La dirección (slug) de cada comité y el estado de su portal. */
export async function direccionesFacilapr(): Promise<DireccionComite[]> {
  return filas<DireccionComite>(
    dbFacilagua,
    `select a.id, a.nombre, a.slug, a.plan::text as plan,
       (select count(*)::int from "Socio" s
          where s."aprId" = a.id and s."userId" is not null) as "conCuenta"
     from "Apr" a
     order by (a.slug is null), a.slug, a.nombre`
  );
}
