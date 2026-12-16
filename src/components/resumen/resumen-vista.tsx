"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CheckCircle2, ClipboardCheck, CreditCard, FileText, MessageCircle, TrendingDown, TrendingUp, Users } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

export type FilaResumen = {
  id: string;
  nombre: string;
  comuna: string | null;
  socios: number;
  leidas: number;
  porAprobar: number;
  /** Día del mes en que este comité suele terminar sus lecturas (promedio de meses anteriores). */
  habitual: number | null;
  /** Null si nunca ha entrado. */
  diasSinEntrar: number | null;
  prueba: boolean;
  /** Enlace de WhatsApp para contactarlo, si dejó su teléfono. */
  whatsapp: string | null;
  /** Su ficha en Comités. */
  ficha: string;
};

export type DatosResumen = {
  hoyDia: number;
  diasMes: number;
  /** «diciembre». */
  mes: string;
  filas: FilaResumen[];
  boletasMes: number;
  comitesConBoletas: number;
  pagos: { monto: number; cantidad: number; tendencia: number | null };
  sociosMes: { m: string; mes: string; v: number }[];
  sociosNuevos: number;
  /** Cómo iba el mes anterior el mismo día; null si no hay con qué comparar. */
  anterior: { pct: number; dia: number; mes: string } | null;
};

type Estado = "aprobar" | "atrasado" | "nuevo" | "curso" | "espera" | "listo" | "prueba";

const ESTADO: Record<Estado, { l: string; color: string; orden: number; variante: "soft" | "danger" | "info" | "warning" | "muted" | "success" }> = {
  aprobar: { l: "Por aprobar", color: "#3607f3", orden: 0, variante: "soft" },
  atrasado: { l: "Atrasado", color: "#c8102e", orden: 1, variante: "danger" },
  nuevo: { l: "Primer mes", color: "#5b86c5", orden: 2, variante: "info" },
  curso: { l: "En curso", color: "#e0a100", orden: 3, variante: "warning" },
  espera: { l: "Aún no parte", color: "#c9c3e6", orden: 4, variante: "muted" },
  listo: { l: "Listo", color: "#1faa63", orden: 5, variante: "success" },
  prueba: { l: "Prueba", color: "#c9c3e6", orden: 6, variante: "muted" },
};

const ACCION: Estado[] = ["aprobar", "atrasado", "nuevo"];
type Pestana = "accion" | "dia" | "todos";

const n = (x: number) => x.toLocaleString("es-CL");
const pesos = (x: number) => (x >= 1_000_000 ? `$${(x / 1_000_000).toFixed(1).replace(".", ",")} M` : `$${n(x)}`);
const iniciales = (s: string) =>
  s
    .replace(/^(Comité( de Agua Potable)?( Rural)?( APR)?|APR)\s+/i, "")
    .split(" ")
    .filter((p) => p.length > 2)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

export function ResumenVista({ datos }: { datos: DatosResumen }) {
  const { hoyDia, diasMes, mes, filas: todas, boletasMes, comitesConBoletas, pagos, sociosMes, sociosNuevos, anterior } = datos;
  const [pestana, setPestana] = useState<Pestana>("accion");
  const [verPrueba, setVerPrueba] = useState(false);

  const estadoDe = (f: FilaResumen): Estado => {
    if (f.prueba) return "prueba";
    if (f.porAprobar > 0) return "aprobar";
    if (f.socios > 0 && f.leidas >= f.socios) return "listo";
    if (f.habitual === null) return "nuevo";
    if (hoyDia > f.habitual) return "atrasado";
    return f.leidas > 0 ? "curso" : "espera";
  };

  const clientes = todas.filter((f) => !f.prueba);
  const socios = clientes.reduce((s, f) => s + f.socios, 0);
  const leidas = clientes.reduce((s, f) => s + f.leidas, 0);
  const pct = socios > 0 ? Math.round((leidas / socios) * 100) : 0;
  const porAprobar = clientes.filter((f) => f.porAprobar > 0);
  const nAprobar = porAprobar.reduce((s, f) => s + f.porAprobar, 0);
  const atrasados = clientes.filter((f) => ["atrasado", "nuevo"].includes(estadoDe(f)));

  const visibles = useMemo(() => todas.filter((f) => verPrueba || !f.prueba), [todas, verPrueba]);
  const cuenta: Record<Pestana, number> = {
    accion: visibles.filter((f) => ACCION.includes(estadoDe(f))).length,
    dia: visibles.filter((f) => estadoDe(f) === "listo").length,
    todos: visibles.length,
  };
  const filas = visibles
    .filter((f) => (pestana === "todos" ? true : pestana === "accion" ? ACCION.includes(estadoDe(f)) : estadoDe(f) === "listo"))
    .sort((a, b) => ESTADO[estadoDe(a)].orden - ESTADO[estadoDe(b)].orden || b.socios - a.socios);

  const segmentos = (["listo", "aprobar", "curso"] as Estado[]).map((e) => ({ e, v: clientes.filter((f) => estadoDe(f) === e).reduce((s, f) => s + f.leidas, 0) }));
  const Tendencia = anterior && pct < anterior.pct ? TrendingDown : TrendingUp;

  return (
    <>
      {/* Fila 1 */}
      <div className="grid gap-4 xl:grid-cols-[1fr_400px]">
        {/* Lecturas del mes */}
        <Card variant="hero" className="relative overflow-hidden">
          <div className="pointer-events-none absolute -top-24 -right-24 size-[340px] rounded-full border-[48px] border-[#3607f3]/[0.035]" />
          <CardHeader className="relative px-6 sm:px-8">
            <CardDescription className="text-[14px] font-medium">Lecturas de {mes}</CardDescription>
            <CardAction>
              <Badge variant="soft" size="pill" className="px-3">
                {diasMes - hoyDia === 0 ? "Hoy termina el mes" : `Quedan ${diasMes - hoyDia} ${diasMes - hoyDia === 1 ? "día" : "días"}`}
              </Badge>
            </CardAction>
          </CardHeader>
          <CardContent className="relative px-6 sm:px-8">
            <div className="mt-3 flex flex-wrap items-end gap-x-4 gap-y-2">
              <p className="text-[64px] leading-[0.9] font-bold tracking-tight text-deep sm:text-[76px]">{pct}%</p>
              <div className="pb-2">
                <p className="text-[15px] font-semibold text-deep">
                  {n(leidas)} de {n(socios)} medidores
                </p>
                {anterior && (
                  <p className="flex items-center gap-1 text-[13px] text-muted-foreground">
                    <Tendencia className="size-3.5" />
                    El {anterior.dia} de {anterior.mes} iba en {anterior.pct}%
                  </p>
                )}
              </div>
            </div>

            {/* Barra apilada por estado */}
            <div className="mt-6">
              <div role="img" aria-label={`Aprobadas ${segmentos[0].v}, por aprobar ${segmentos[1].v}, en carga ${segmentos[2].v}, de ${socios}`} className="flex h-3 overflow-hidden rounded-full bg-[#ebe7fb]">
                {segmentos.map(({ e, v }) => (
                  <div key={e} className={cn("h-full border-r-2 border-white last:border-0", e === "listo" ? "bg-[#1faa63]" : e === "aprobar" ? "bg-primary" : "bg-[#a996fb]")} style={{ width: `${socios > 0 ? (v / socios) * 100 : 0}%` }} />
                ))}
              </div>
              <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-[12.5px] text-muted-foreground">
                <Leyenda color="bg-[#1faa63]">Aprobadas</Leyenda>
                <Leyenda color="bg-primary">Por aprobar</Leyenda>
                <Leyenda color="bg-[#a996fb]">En carga</Leyenda>
                <Leyenda color="bg-[#ebe7fb] ring-1 ring-[#d9d3f3]">Sin leer</Leyenda>
              </div>
            </div>

            <div className="mt-7 grid gap-3 sm:grid-cols-3">
              <Cifra icon={ClipboardCheck} titulo="Por aprobar" valor={String(nAprobar)} sub={`lecturas en ${porAprobar.length} ${porAprobar.length === 1 ? "comité" : "comités"}`} />
              <Cifra icon={FileText} titulo="Boletas emitidas" valor={n(boletasMes)} sub={`${comitesConBoletas} de ${clientes.length} ${clientes.length === 1 ? "comité" : "comités"}`} />
              <Cifra icon={CreditCard} titulo="Pagos en línea" valor={pesos(pagos.monto)} sub={`${n(pagos.cantidad)} ${pagos.cantidad === 1 ? "pago" : "pagos"}`} tendencia={pagos.tendencia === null ? undefined : `${pagos.tendencia >= 0 ? "+" : ""}${pagos.tendencia}%`} />
            </div>
          </CardContent>
        </Card>

        {/* Socios */}
        <Card variant="hero" className="bg-[linear-gradient(180deg,#f6f3ff_0%,#ffffff_100%)] sm:py-7">
          <CardHeader className="px-6 sm:px-7">
            <span className="grid size-11 place-items-center rounded-2xl bg-white text-primary shadow-[0_2px_8px_-2px_rgb(29_15_134/0.15)]">
              <Users className="size-5" />
            </span>
            {sociosNuevos > 0 && (
              <CardAction>
                <Badge variant="success" size="pill" className="gap-1">
                  <TrendingUp />+{n(sociosNuevos)} este mes
                </Badge>
              </CardAction>
            )}
          </CardHeader>
          <CardContent className="flex flex-1 flex-col px-6 sm:px-7">
            <CardDescription className="mt-5 text-[14px] font-medium">Socios en la plataforma</CardDescription>
            <p className="text-[44px] leading-tight font-bold tracking-tight text-deep">{n(socios)}</p>
            <div className="mt-auto pt-4">
              <CurvaSocios datos={sociosMes} />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Fila 2 */}
      <div className="mt-4 grid gap-4 lg:grid-cols-2 2xl:grid-cols-[1fr_1fr_400px]">
        {/* Por aprobar */}
        <Card variant="panel">
          <CardHeader>
            <CardTitle>Por aprobar</CardTitle>
            <CardDescription>Sin tu aprobación no pueden emitir boletas.</CardDescription>
            <CardAction>
              <Badge variant="soft" size="pill">
                {nAprobar} {nAprobar === 1 ? "lectura" : "lecturas"}
              </Badge>
            </CardAction>
          </CardHeader>
          <CardContent className="mt-4">
            {porAprobar.length === 0 ? (
              <p className="flex items-center gap-2 py-6 text-[13.5px] text-muted-foreground">
                <CheckCircle2 className="size-4 text-[#1faa63]" />
                No hay lecturas esperando.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {porAprobar.map((f) => (
                  <li key={f.id} className="flex items-center gap-3 rounded-2xl bg-[#f7f6fd] p-3">
                    <Avatar shape="rounded" className="size-10">
                      <AvatarFallback className="bg-white shadow-[0_1px_3px_rgb(29_15_134/0.08)]">{iniciales(f.nombre)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-semibold">{f.nombre}</p>
                      <p className="text-[12.5px] text-muted-foreground">
                        {f.porAprobar} {f.porAprobar === 1 ? "lectura esperando" : "lecturas esperando"}
                      </p>
                    </div>
                    <Button asChild variant="soft" size="panel">
                      <Link href="/facilapr/lecturas">Revisar</Link>
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
          <CardFooter>
            <Button asChild variant="linkArrow">
              <Link href="/facilapr/lecturas">
                Ir a lecturas por aprobar
                <ArrowUpRight />
              </Link>
            </Button>
          </CardFooter>
        </Card>

        {/* Estado por comité */}
        <Card variant="panel">
          <CardHeader>
            <CardTitle>Estado por comité</CardTitle>
            <CardDescription>
              {clientes.length} {clientes.length === 1 ? "comité cliente" : "comités clientes"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Dona filas={clientes} estadoDe={estadoDe} />
          </CardContent>
          <CardFooter>
            <Button asChild variant="linkArrow">
              <Link href="/facilapr/lecturas">
                Ver lecturas de todos
                <ArrowUpRight />
              </Link>
            </Button>
          </CardFooter>
        </Card>

        {/* Necesitan un llamado */}
        <Card variant="panel" className="lg:col-span-2 2xl:col-span-1">
          <CardHeader>
            <CardTitle>Necesitan un llamado</CardTitle>
            <CardDescription>Atrasados respecto a su propio ritmo.</CardDescription>
            <CardAction>
              <Badge variant="danger" size="pill">
                {atrasados.length}
              </Badge>
            </CardAction>
          </CardHeader>
          <CardContent className="mt-4">
            {atrasados.length === 0 ? (
              <p className="flex items-center gap-2 py-6 text-[13.5px] text-muted-foreground">
                <CheckCircle2 className="size-4 text-[#1faa63]" />
                Todos van a su ritmo.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {atrasados.map((f) => (
                  <li key={f.id} className="flex items-center gap-3 rounded-2xl bg-[#fdf5f6] p-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-semibold">{f.nombre}</p>
                      <p className="text-[12.5px] text-[#b3122e]">{motivoLlamado(estadoDe(f), f)}</p>
                    </div>
                    <Button asChild variant="outline" size="panel">
                      {f.whatsapp ? (
                        <a href={f.whatsapp} target="_blank" rel="noreferrer">
                          <MessageCircle />
                          Contactar
                        </a>
                      ) : (
                        <Link href={f.ficha}>Ver</Link>
                      )}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
          <CardFooter>
            <Button asChild variant="linkArrow">
              <Link href="/facilapr/comites">
                Ver todos los comités
                <ArrowUpRight />
              </Link>
            </Button>
          </CardFooter>
        </Card>
      </div>

      {/* Tabla de comités */}
      <Card variant="panel" className="mt-4 overflow-hidden pb-0">
        <CardHeader className="flex flex-wrap items-center gap-3 pb-4">
          <div className="mr-auto">
            <CardTitle>Comités</CardTitle>
            <CardDescription className="mt-1.5">Avance de lecturas de {mes}</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Switch id="ver-prueba" checked={verPrueba} onCheckedChange={setVerPrueba} />
            <Label htmlFor="ver-prueba" className="cursor-pointer text-[13px] font-medium text-muted-foreground">
              Cuentas de prueba
            </Label>
          </div>
          <Tabs value={pestana} onValueChange={(v) => setPestana(v as Pestana)} className="max-sm:w-full">
            <TabsList className="max-sm:w-full">
              {(
                [
                  ["accion", "Requieren acción", "Acción"],
                  ["dia", "Al día", "Al día"],
                  ["todos", "Todos", "Todos"],
                ] as const
              ).map(([k, l, corto]) => (
                <TabsTrigger key={k} value={k}>
                  <span className="sm:hidden">{corto}</span>
                  <span className="max-sm:hidden">{l}</span>
                  <span className={cn("ml-0.5", pestana === k && "text-primary")}>{cuenta[k]}</span>
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </CardHeader>

        <CardContent className="px-0">
          {/* Escritorio */}
          <Table className="table-fixed border-t border-[#ebe8f7] max-md:hidden">
            <TableHeader>
              <TableRow>
                <TableHead>Comité</TableHead>
                <TableHead className="w-[130px] px-6 max-2xl:hidden">Comuna</TableHead>
                <TableHead className="w-[90px] px-6 text-right max-xl:hidden">Socios</TableHead>
                <TableHead className="w-[220px]">Lecturas</TableHead>
                <TableHead className="w-[160px]">Estado</TableHead>
                <TableHead className="w-[130px]" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {filas.map((f) => {
                const e = estadoDe(f);
                const p = f.socios > 0 ? Math.min(100, Math.round((f.leidas / f.socios) * 100)) : 0;
                return (
                  <TableRow key={f.id}>
                    <TableCell>
                      <div className="flex min-w-0 items-center gap-3">
                        <AvatarComite f={f} />
                        <div className="min-w-0">
                          <p className="truncate text-[14px] font-semibold">{f.nombre}</p>
                          <p className="truncate text-[12.5px] text-muted-foreground">{f.comuna ?? "Sin comuna"}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-[13.5px] max-2xl:hidden">{f.comuna ?? "—"}</TableCell>
                    <TableCell className="text-right text-[13.5px] font-medium max-xl:hidden">{n(f.socios)}</TableCell>
                    <TableCell>
                      <Avance p={p} />
                      {f.habitual !== null && e !== "listo" && <p className="mt-1 text-[12px] text-muted-foreground">Suele terminar el día {f.habitual}</p>}
                    </TableCell>
                    <TableCell>
                      <EstadoBadge e={e} f={f} />
                    </TableCell>
                    <TableCell className="text-right">
                      <Accion e={e} f={f} />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>

          {/* Móvil */}
          <ul className="border-t border-[#ebe8f7] md:hidden">
            {filas.map((f) => {
              const e = estadoDe(f);
              const p = f.socios > 0 ? Math.min(100, Math.round((f.leidas / f.socios) * 100)) : 0;
              return (
                <li key={f.id} className="space-y-3 border-b border-[#f0eef8] px-5 py-4 last:border-0">
                  <div className="flex items-center gap-3">
                    <AvatarComite f={f} />
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] leading-snug font-semibold">{f.nombre}</p>
                      <p className="text-[12.5px] text-muted-foreground">
                        {f.comuna ?? "Sin comuna"} · {n(f.socios)} socios
                      </p>
                    </div>
                  </div>
                  <Avance p={p} />
                  <div className="flex items-center justify-between gap-2">
                    <EstadoBadge e={e} f={f} />
                    <Accion e={e} f={f} />
                  </div>
                </li>
              );
            })}
          </ul>

          {filas.length === 0 && (
            <p className="flex items-center justify-center gap-2 border-t border-[#ebe8f7] px-5 py-12 text-[13.5px] text-muted-foreground">
              <CheckCircle2 className="size-4 text-[#1faa63]" />
              Nada por aquí.
            </p>
          )}
        </CardContent>
      </Card>
      <p className="mt-3 text-[12px] text-muted-foreground">Las cifras de arriba no incluyen cuentas de prueba.</p>
    </>
  );
}

function motivoLlamado(e: Estado, f: FilaResumen) {
  if (e === "nuevo") return "Primer mes, aún sin lecturas";
  if (f.diasSinEntrar === null) return "Nunca ha entrado";
  if (f.diasSinEntrar > 20) return `Sin entrar hace ${f.diasSinEntrar} días`;
  return `Otros meses terminaba el día ${f.habitual}`;
}

/* ───────────────────────── Piezas ───────────────────────── */

function Leyenda({ color, children }: { color: string; children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={cn("size-2 rounded-full", color)} />
      {children}
    </span>
  );
}

function Cifra({ icon: Icon, titulo, valor, sub, tendencia }: { icon: typeof Users; titulo: string; valor: string; sub: string; tendencia?: string }) {
  return (
    <Card variant="tile">
      <CardDescription className="flex items-center gap-2 text-[13px]">
        <Icon className="size-4 text-primary" />
        {titulo}
      </CardDescription>
      <p className="mt-1.5 flex items-baseline gap-2 text-[26px] leading-tight font-bold text-deep">
        {valor}
        {tendencia && <span className="text-[12.5px] font-semibold text-[#0b7a46]">{tendencia}</span>}
      </p>
      <p className="text-[12.5px] text-muted-foreground">{sub}</p>
    </Card>
  );
}

function AvatarComite({ f }: { f: FilaResumen }) {
  return (
    <Avatar shape="rounded" className="size-10">
      <AvatarFallback className={cn(f.prueba && "bg-muted text-muted-foreground")}>{iniciales(f.nombre)}</AvatarFallback>
    </Avatar>
  );
}

function Avance({ p }: { p: number }) {
  return (
    <div className="flex items-center gap-3">
      <Progress value={p} tone={p === 100 ? "success" : "primary"} aria-label={`${p}% leído`} className="flex-1" />
      <span className="w-10 text-right text-[13px] leading-none font-semibold">{p}%</span>
    </div>
  );
}

function EstadoBadge({ e, f }: { e: Estado; f: FilaResumen }) {
  return (
    <Badge variant={ESTADO[e].variante} size="pill" dot>
      {e === "aprobar" ? `${f.porAprobar} por aprobar` : ESTADO[e].l}
    </Badge>
  );
}

function Accion({ e, f }: { e: Estado; f: FilaResumen }) {
  if (e === "aprobar")
    return (
      <Button asChild variant="soft" size="panel">
        <Link href="/facilapr/lecturas">Revisar</Link>
      </Button>
    );
  if (e === "atrasado" || e === "nuevo")
    return (
      <Button asChild variant="outline" size="panel">
        {f.whatsapp ? (
          <a href={f.whatsapp} target="_blank" rel="noreferrer">
            Contactar
          </a>
        ) : (
          <Link href={f.ficha}>Ver</Link>
        )}
      </Button>
    );
  return (
    <Button asChild variant="ghost" size="panel" className="px-2 font-medium text-muted-foreground hover:bg-transparent hover:text-primary">
      <Link href={f.ficha}>
        Abrir
        <ArrowUpRight />
      </Link>
    </Button>
  );
}

/** Escala de tres marcas con números redondos que cubre todos los valores. */
function escala(valores: number[]) {
  const bajo = Math.min(...valores);
  const alto = Math.max(...valores);
  const paso = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].find((p) => (alto - bajo) / p <= 3) ?? 1000;
  let min = Math.floor(bajo / paso) * paso;
  let max = Math.ceil(alto / paso) * paso;
  if (max === min) max = min + paso;
  if ((max - min) % 2 === 1) max += 1;
  min = Math.max(0, min);
  return { min, max, ticks: [min, (min + max) / 2, max] };
}

function CurvaSocios({ datos }: { datos: { m: string; mes: string; v: number }[] }) {
  const [activo, setActivo] = useState<number | null>(null);
  if (datos.length < 2) return null;
  const ultimo = datos.length - 1;
  const i = activo ?? ultimo;
  const { min, max, ticks } = escala(datos.map((d) => d.v));
  const W = 100;
  const H = 100;
  const x = (k: number) => (k / ultimo) * W;
  const y = (v: number) => H - ((v - min) / (max - min)) * H;

  // Curva suave entre puntos
  const pts = datos.map((d, k) => [x(k), y(d.v)] as const);
  let linea = `M${pts[0][0]},${pts[0][1]}`;
  for (let k = 1; k < pts.length; k++) {
    const [x0, y0] = pts[k - 1];
    const [x1, y1] = pts[k];
    const cx = (x0 + x1) / 2;
    linea += ` C${cx},${y0} ${cx},${y1} ${x1},${y1}`;
  }
  const area = `${linea} L${W},${H} L0,${H} Z`;

  const d = datos[i];
  const prev = datos[i - 1];
  const delta = prev ? d.v - prev.v : null;
  const izquierda = x(i) > 60;

  return (
    <div className="select-none">
      <div className="relative ml-9 h-[132px]">
        {ticks.map((t) => (
          <div key={t} className="absolute inset-x-0 flex items-center" style={{ top: `${y(t)}%` }}>
            <span className="absolute -left-9 w-7 -translate-y-1/2 text-right text-[11px] text-muted-foreground tabular-nums">{t}</span>
            <span className={cn("h-px w-full", t === min ? "bg-[#d9d4ee]" : "bg-[repeating-linear-gradient(90deg,#e7e3f6_0_4px,transparent_4px_8px)]")} />
          </div>
        ))}

        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden>
          <defs>
            <linearGradient id="socios-area" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#3607f3" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#3607f3" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={area} fill="url(#socios-area)" />
          <path d={linea} fill="none" stroke="#3607f3" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>

        <div className="pointer-events-none absolute top-0 bottom-0 w-px bg-[#3607f3]/25 transition-[left] duration-150" style={{ left: `${x(i)}%` }} />

        {datos.map((p, k) => (
          <span key={p.m} className={cn("pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-150", k === i ? "size-3 bg-primary ring-4 ring-[#3607f3]/15" : "size-2 border-2 border-[#3607f3] bg-white")} style={{ left: `${x(k)}%`, top: `${y(p.v)}%` }} />
        ))}

        <div className={cn("pointer-events-none absolute z-10 rounded-lg border border-[#e4def9] bg-white px-2.5 py-1.5 whitespace-nowrap shadow-[0_8px_20px_-10px_rgb(29_15_134/0.35)] transition-[left,top] duration-150", izquierda ? "-translate-x-[calc(100%+10px)]" : "translate-x-[10px]", "-translate-y-[calc(100%+6px)]")} style={{ left: `${x(i)}%`, top: `${y(d.v)}%` }}>
          <p className="text-[11px] leading-tight text-muted-foreground">{d.mes}</p>
          <p className="text-[13px] leading-tight font-bold text-deep">
            {n(d.v)} socios
            {delta !== null && delta !== 0 && <span className={cn("ml-1.5 text-[11.5px] font-semibold", delta > 0 ? "text-[#0b7a46]" : "text-[#b3122e]")}>{delta > 0 ? `+${delta}` : delta}</span>}
          </p>
        </div>

        {datos.map((p, k) => (
          <button key={p.m} type="button" aria-label={`${p.m}: ${p.v} socios`} onMouseEnter={() => setActivo(k)} onMouseLeave={() => setActivo(null)} onFocus={() => setActivo(k)} onBlur={() => setActivo(null)} className="absolute inset-y-0 -translate-x-1/2 cursor-default rounded-md outline-none focus-visible:bg-[#3607f3]/5" style={{ left: `${x(k)}%`, width: `${100 / ultimo}%` }} />
        ))}
      </div>

      <div className="relative mt-2 ml-9 h-4">
        {datos.map((p, k) => (
          <span key={p.m} className={cn("absolute -translate-x-1/2 text-[12px] transition-colors", k === i ? "font-semibold text-deep" : "text-muted-foreground")} style={{ left: `${x(k)}%` }}>
            {p.m}
          </span>
        ))}
      </div>
    </div>
  );
}

function Dona({ filas, estadoDe }: { filas: FilaResumen[]; estadoDe: (f: FilaResumen) => Estado }) {
  const grupos = (["listo", "aprobar", "curso", "atrasado", "espera", "nuevo"] as Estado[]).map((e) => ({ e, c: filas.filter((f) => estadoDe(f) === e).length })).filter((g) => g.c > 0);
  const total = filas.length;
  if (total === 0) return <p className="py-6 text-[13.5px] text-muted-foreground">Aún no hay comités clientes.</p>;
  const listos = filas.filter((f) => estadoDe(f) === "listo").length;
  const R = 52;
  const C = 2 * Math.PI * R;
  const hueco = 4;
  let acc = 0;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-6">
      <div className="relative size-[148px] flex-none">
        <svg viewBox="0 0 140 140" className="size-full -rotate-90">
          {grupos.map((g) => {
            const largo = (g.c / total) * C;
            const el = <circle key={g.e} cx="70" cy="70" r={R} fill="none" stroke={ESTADO[g.e].color} strokeWidth="16" strokeDasharray={`${Math.max(largo - (grupos.length > 1 ? hueco : 0), 1)} ${C}`} strokeDashoffset={-acc} />;
            acc += largo;
            return el;
          })}
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="text-[30px] leading-none font-bold text-deep">
              {listos}/{total}
            </p>
            <p className="mt-1 text-[12px] text-muted-foreground">listos</p>
          </div>
        </div>
      </div>
      <ul className="min-w-[160px] flex-1 space-y-2.5">
        {grupos.map((g) => (
          <li key={g.e} className="flex items-center gap-2.5 text-[13.5px]">
            <span className="size-2.5 flex-none rounded-full" style={{ background: ESTADO[g.e].color }} />
            <span className="flex-1 text-muted-foreground">{ESTADO[g.e].l}</span>
            <span className="font-semibold text-deep">{g.c}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
