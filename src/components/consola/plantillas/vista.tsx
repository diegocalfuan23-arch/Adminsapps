"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowDownWideNarrow, CheckCheck, Coins, Copy, Eye, Loader2, MessageSquareText, MoreHorizontal, Pencil, Plus, RefreshCw, Search, Send, Trash2, TriangleAlert } from "lucide-react";

import { plantillasFacilapr, type DatosPlantillas } from "@/app/(panel)/facilapr/plantillas/acciones";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Toaster } from "@/components/ui/sonner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { DatosUso } from "@/lib/plantillas-consola";
import { nombreMes } from "@/lib/tiempo";
import { cn } from "@/lib/utils";
import { ESTADO_BADGE, aPlantilla, n, nombreCorto, pct, sum, textoConEjemplos, type EstadoUi, type Plantilla } from "./comun";
import { Detalle, type StatsPlantilla, type ValoresPlantilla } from "./detalle";
import { BarrasDia, Cifra, Componentes, Sparkline } from "./piezas";
import { RecargarDialog } from "./recargar";

type Periodo = 7 | 30;
type Abierta = { id: string | null; tab: "uso" | "editar"; borrador?: Plantilla | null };
type Acumulado = { total: number; entregados: number; leidos: number; fallidos: number; porDia: number[]; porComite: Map<string, number> };

const ESTADOS_FILTRO: EstadoUi[] = ["Aprobada", "En revisión", "Rechazada", "Pausada", "Desactivada"];
const PLURAL: Record<EstadoUi, string> = { Aprobada: "Aprobadas", "En revisión": "En revisión", Rechazada: "Rechazadas", Pausada: "Pausadas", Desactivada: "Desactivadas" };

export function PlantillasVista({ inicial, uso }: { inicial: DatosPlantillas; uso: DatosUso }) {
  const router = useRouter();
  const [datos, setDatos] = useState(inicial);
  const [periodo, setPeriodo] = useState<Periodo>(30);
  const [abierta, setAbierta] = useState<Abierta | null>(null);
  const [borrar, setBorrar] = useState<Plantilla | null>(null);
  const [vistaTabla, setVistaTabla] = useState<"plantillas" | "comites">("plantillas");
  const [q, setQ] = useState("");
  const [filtro, setFiltro] = useState<"todas" | EstadoUi>("todas");
  const [orden, setOrden] = useState<"envios" | "nombre">("envios");
  const [trabajando, setTrabajando] = useState<string | null>(null);
  const [recarga, setRecarga] = useState<{ comite?: string } | null>(null);
  // Lo recargado en esta sesión, hasta que la página vuelva a leer la base.
  const [sumado, setSumado] = useState<Record<string, number>>({});
  const [, iniciar] = useTransition();

  const plantillas = useMemo(() => datos.plantillas.map(aPlantilla), [datos.plantillas]);
  const faltan = datos.propias.filter((nombre) => !datos.plantillas.some((p) => p.nombre === nombre));

  /** Lo que se pidió a Facilapr (y por él, a Meta): al terminar deja la lista nueva y avisa. */
  function ejecutar(clave: string, pedido: Parameters<typeof plantillasFacilapr>[0], exito: string, alTerminar?: () => void) {
    setTrabajando(clave);
    iniciar(async () => {
      const r = await plantillasFacilapr(pedido);
      if (r.ok) {
        setDatos(r.datos);
        alTerminar?.();
        toast.success(exito);
        router.refresh();
      } else toast.error(r.error);
      setTrabajando(null);
    });
  }

  const { dias, stats, porDia, total, anterior, entregados, leidos, fallidos } = useMemo(() => {
    const dias = uso.dias.slice(-periodo);
    const previos = new Set(uso.dias.slice(-2 * periodo, -periodo));
    const indice = new Map(dias.map((d, i) => [d, i]));
    const stats = new Map<string, Acumulado>();
    const porDia = Array(dias.length).fill(0) as number[];
    let anterior = 0;
    for (const f of uso.filas) {
      const i = indice.get(f.dia);
      if (i === undefined) {
        if (previos.has(f.dia)) anterior += f.enviados;
        continue;
      }
      const s = stats.get(f.plantilla) ?? { total: 0, entregados: 0, leidos: 0, fallidos: 0, porDia: Array(dias.length).fill(0), porComite: new Map<string, number>() };
      s.total += f.enviados;
      s.entregados += f.entregados;
      s.leidos += f.leidos;
      s.fallidos += f.fallidos;
      s.porDia[i] += f.enviados;
      s.porComite.set(f.aprId, (s.porComite.get(f.aprId) ?? 0) + f.enviados);
      stats.set(f.plantilla, s);
      porDia[i] += f.enviados;
    }
    const todos = [...stats.values()];
    return { dias, stats, porDia, total: sum(porDia), anterior, entregados: sum(todos.map((s) => s.entregados)), leidos: sum(todos.map((s) => s.leidos)), fallidos: sum(todos.map((s) => s.fallidos)) };
  }, [uso, periodo]);

  const vacio: Acumulado = useMemo(() => ({ total: 0, entregados: 0, leidos: 0, fallidos: 0, porDia: Array(dias.length).fill(0), porComite: new Map() }), [dias.length]);
  const de = (nombre: string) => stats.get(nombre) ?? vacio;

  const hoy = uso.dias.at(-1)!;
  const mesActual = hoy.slice(0, 7);
  const porComite = useMemo(() => {
    const mes = new Map<string, number>();
    for (const f of uso.filas) if (f.dia.startsWith(mesActual)) mes.set(f.aprId, (mes.get(f.aprId) ?? 0) + f.enviados - f.fallidos);
    return uso.comites
      .map((c) => {
        const usos = [...stats.entries()]
          .map(([nombre, s]) => ({ nombre, v: s.porComite.get(c.id) ?? 0 }))
          .filter((u) => u.v > 0)
          .sort((a, b) => b.v - a.v);
        const cuota = c.cuota + c.extra + (sumado[c.id] ?? 0);
        return { c, total: sum(usos.map((u) => u.v)), usos, mes: mes.get(c.id) ?? 0, cuota, extra: c.extra + (sumado[c.id] ?? 0) };
      })
      .sort((a, b) => b.total - a.total || a.c.nombre.localeCompare(b.c.nombre));
  }, [uso, stats, mesActual, sumado]);
  const recargables = useMemo(() => uso.comites.filter((c) => !c.prueba).map((c) => ({ ...c, extra: c.extra + (sumado[c.id] ?? 0) })), [uso.comites, sumado]);
  const usoMes = useMemo(() => Object.fromEntries(porComite.map((x) => [x.c.id, x.mes])), [porComite]);
  const comitesActivos = porComite.filter((x) => x.total > 0).length;

  const masUsadas = plantillas
    .map((p) => ({ p, total: de(p.nombre).total }))
    .filter((x) => x.total > 0)
    .sort((a, b) => b.total - a.total)
    .slice(0, 6);

  const conteo = (e: EstadoUi) => plantillas.filter((p) => p.estado === e).length;
  const visibles = plantillas
    .filter((p) => filtro === "todas" || p.estado === filtro)
    .filter((p) => !q.trim() || p.nombre.includes(q.trim().toLowerCase().replace(/\s+/g, "_")) || (p.cuerpo ?? "").toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => (orden === "nombre" ? a.nombre.localeCompare(b.nombre) : de(b.nombre).total - de(a.nombre).total || a.nombre.localeCompare(b.nombre)));

  const actual = abierta?.id ? (plantillas.find((p) => p.id === abierta.id) ?? null) : null;
  const variacion = anterior ? (total - anterior) / anterior : null;

  const statsDe = (p: Plantilla): StatsPlantilla => {
    const s = de(p.nombre);
    return {
      total: s.total,
      entregados: s.entregados,
      leidos: s.leidos,
      porDia: s.porDia,
      porComite: uso.comites
        .map((c) => ({ id: c.id, nombre: c.nombre, v: s.porComite.get(c.id) ?? 0 }))
        .filter((x) => x.v > 0)
        .sort((a, b) => b.v - a.v),
    };
  };

  function guardar(v: ValoresPlantilla, nueva: boolean) {
    if (nueva) {
      ejecutar("__nueva", { nueva: { nombre: v.nombre, categoria: v.categoria, texto: v.cuerpo, ejemplos: v.ejemplos, encabezado: v.encabezado, pie: v.pie || null, botones: v.botones } }, "Plantilla enviada a Meta. Queda en revisión.", () => setAbierta(null));
    } else if (actual) {
      ejecutar("__editar", { editar: { id: actual.id, texto: v.cuerpo, ejemplos: v.ejemplos, encabezado: v.encabezado, pie: v.pie || null, botones: v.botones } }, "Cambios enviados a Meta. Queda en revisión.", () => setAbierta(null));
    }
  }

  const duplicar = (p: Plantilla) => {
    const medio = ["imagen", "video", "documento"].includes(p.encabezado.tipo);
    setAbierta({ id: null, tab: "editar", borrador: { ...p, encabezado: medio ? { tipo: "ninguno" } : p.encabezado } });
    toast("Escribe el nombre de la copia", { description: `Basada en ${p.nombre}` });
  };

  const abrir = (p: Plantilla, tab: "uso" | "editar" = "uso") => setAbierta({ id: p.id, tab });

  return (
    <main>
      <Toaster position="bottom-center" />

      <header className="flex flex-wrap items-end gap-4 pt-2 pb-6">
        <div className="min-w-0">
          <h1 className="text-[28px] font-bold tracking-tight text-deep sm:text-[32px]">Plantillas</h1>
          <p className="mt-0.5 text-[14px] text-muted-foreground">WhatsApp del número de FacilAPR</p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2 max-sm:w-full">
          <ToggleGroup type="single" variant="segmented" value={String(periodo)} onValueChange={(v) => v && setPeriodo(Number(v) as Periodo)} aria-label="Periodo">
            <ToggleGroupItem value="7">7 días</ToggleGroupItem>
            <ToggleGroupItem value="30">30 días</ToggleGroupItem>
          </ToggleGroup>
          <Button variant="outline" size="icon" className="size-11 rounded-xl" aria-label="Actualizar estados desde Meta" disabled={trabajando !== null} onClick={() => ejecutar("__actualizar", {}, "Estados actualizados desde Meta")}>
            <RefreshCw className={cn(trabajando === "__actualizar" && "animate-spin")} />
          </Button>
          <Button variant="outline" size="lg" className="h-11 rounded-xl px-4 max-sm:flex-1" onClick={() => setRecarga({})}>
            <Coins />
            Recargar
          </Button>
          <Button size="lg" className="h-11 rounded-xl px-5 shadow-[0_8px_20px_-8px_rgb(54_7_243/0.7)] max-sm:flex-1" onClick={() => setAbierta({ id: null, tab: "editar" })}>
            <Plus />
            Nueva plantilla
          </Button>
        </div>
      </header>

      {faltan.length > 0 && (
        <Card variant="tile" className="mb-4 flex flex-row flex-wrap items-center gap-3 py-3">
          <p className="text-[13px] font-semibold text-deep">Faltan {faltan.length === 1 ? "una plantilla" : `${faltan.length} plantillas`} del sistema en Meta</p>
          <span className="flex flex-wrap gap-2">
            {faltan.map((nombre) => (
              <Button key={nombre} type="button" variant="soft" size="sm" className="rounded-lg font-mono" disabled={trabajando !== null} onClick={() => ejecutar(nombre, { crear: nombre }, `${nombre} enviada a Meta`)}>
                {trabajando === nombre ? <Loader2 className="animate-spin" /> : <Plus />}
                {nombre}
              </Button>
            ))}
          </span>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Cifra icon={Send} titulo="Mensajes enviados" valor={n(total)} tendencia={variacion === null ? undefined : `${variacion >= 0 ? "+" : ""}${Math.round(variacion * 100)}%`} nota={`vs. los ${periodo} días anteriores`} />
        <Cifra icon={CheckCheck} titulo="Entregados" valor={pct(total ? entregados / total : 0)} />
        <Cifra icon={Eye} titulo="Leídos" valor={pct(total ? leidos / total : 0)} />
        <Cifra icon={TriangleAlert} titulo="No entregados" valor={n(fallidos)} alerta={fallidos > 0} />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card variant="panel">
          <CardHeader>
            <CardTitle>Envíos por día</CardTitle>
          </CardHeader>
          <CardContent>
            <BarrasDia
              dias={dias}
              datos={porDia}
              top={(k) =>
                [...stats.entries()]
                  .map(([nombre, s]) => ({ nombre, v: s.porDia[k] }))
                  .filter((x) => x.v > 0)
                  .sort((a, b) => b.v - a.v)
                  .slice(0, 3)
              }
            />
          </CardContent>
        </Card>

        <Card variant="panel">
          <CardHeader>
            <CardTitle>Más usadas</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-1 pt-1">
            {masUsadas.length === 0 && <p className="py-6 text-center text-[13px] text-muted-foreground">Sin envíos en el periodo.</p>}
            {masUsadas.map(({ p, total: t }) => (
              <Button key={p.id} type="button" variant="ghost" onClick={() => abrir(p)} className="group -mx-2 grid h-auto w-auto justify-stretch gap-1.5 rounded-lg px-2 py-1.5 text-left font-normal hover:bg-[#faf9ff]">
                <span className="flex items-baseline justify-between gap-3 text-[13px]">
                  <span className="truncate font-mono text-[12.5px] font-semibold text-deep group-hover:text-primary">{p.nombre}</span>
                  <span className="flex-none font-semibold text-deep">{n(t)}</span>
                </span>
                <span className="h-1.5 overflow-hidden rounded-full bg-lav">
                  <span className="block h-full rounded-full bg-primary" style={{ width: `${(t / (masUsadas[0]?.total || 1)) * 100}%` }} />
                </span>
              </Button>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card variant="panel" className="mt-4 gap-4 overflow-hidden pb-0">
        <Tabs value={vistaTabla} onValueChange={(v) => setVistaTabla(v as "plantillas" | "comites")} className="gap-0">
          <CardHeader className="flex flex-wrap items-center gap-3">
            <CardTitle className="flex items-center gap-2">
              {vistaTabla === "plantillas" ? "Plantillas" : "Uso por comité"}
              <Badge variant="muted" size="pill">
                {vistaTabla === "plantillas" ? plantillas.length : comitesActivos}
              </Badge>
            </CardTitle>
            <TabsList variant="segmented" className="ml-auto" aria-label="Ver por">
              <TabsTrigger value="plantillas">Por plantilla</TabsTrigger>
              <TabsTrigger value="comites">Por comité</TabsTrigger>
            </TabsList>
          </CardHeader>

          <TabsContent value="plantillas" className="mt-4">
            <div className="flex flex-wrap items-center gap-2 px-6 pb-4">
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar plantilla" aria-label="Buscar plantilla" className="h-10 rounded-xl pl-9" />
              </div>
              <ToggleGroup type="single" variant="segmented" value={filtro} onValueChange={(v) => v && setFiltro(v as typeof filtro)} aria-label="Filtrar por estado" className="flex-wrap">
                <ToggleGroupItem value="todas">Todas</ToggleGroupItem>
                {ESTADOS_FILTRO.filter((e) => conteo(e) > 0 || e === "Aprobada" || e === "En revisión").map((e) => (
                  <ToggleGroupItem key={e} value={e} disabled={!conteo(e)}>
                    {PLURAL[e]}
                    <span className="ml-1 text-[12px] font-medium text-muted-foreground">{conteo(e)}</span>
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>

            {visibles.length === 0 && (
              <div className="grid place-items-center border-t border-[#f0eef8] px-6 py-12 text-center">
                <Search className="size-7 text-primary" />
                <p className="mt-2 font-semibold text-deep">Sin resultados</p>
                <Button
                  variant="linkArrow"
                  className="mt-1"
                  onClick={() => {
                    setQ("");
                    setFiltro("todas");
                  }}
                >
                  Limpiar filtros
                </Button>
              </div>
            )}

            <Table className={cn("table-fixed max-md:hidden [&_td]:py-2.5", !visibles.length && "hidden")}>
              <TableHeader>
                <TableRow>
                  <TableHead>Plantilla</TableHead>
                  <TableHead className="w-[130px] max-xl:hidden">Categoría</TableHead>
                  <TableHead className="w-[150px]">Estado</TableHead>
                  <TableHead className="w-[210px] max-lg:w-[190px]">
                    <button type="button" onClick={() => setOrden((o) => (o === "envios" ? "nombre" : "envios"))} className="inline-flex items-center gap-1 font-[inherit] hover:text-deep" aria-label={orden === "envios" ? "Ordenar por nombre" : "Ordenar por envíos"}>
                      Envíos
                      <ArrowDownWideNarrow className={cn("size-3.5", orden === "envios" ? "text-primary" : "opacity-40")} />
                    </button>
                  </TableHead>
                  <TableHead className="w-[96px] text-right max-xl:hidden">Leídos</TableHead>
                  <TableHead className="w-[96px] text-right max-2xl:hidden">Comités</TableHead>
                  <TableHead className="w-14" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibles.map((p) => {
                  const s = de(p.nombre);
                  return (
                    <TableRow key={p.id} className="cursor-pointer" onClick={() => abrir(p)}>
                      <TableCell>
                        <p className="flex items-center gap-1.5" title={p.cuerpo ? textoConEjemplos(p.cuerpo, p.ejemplos) : undefined}>
                          <span className="min-w-0 truncate font-mono text-[13px] font-semibold text-deep">{p.nombre}</span>
                          <Componentes encabezado={p.encabezado} botones={p.botones} />
                        </p>
                      </TableCell>
                      <TableCell className="max-xl:hidden">
                        <Badge variant={p.categoria === "Marketing" ? "info" : "muted"} size="pill">
                          {p.categoria}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={ESTADO_BADGE[p.estado]} size="pill" dot>
                          {p.estado}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <span className="w-14 text-[14px] font-bold text-deep">{n(s.total)}</span>
                          <Sparkline datos={s.porDia} />
                        </div>
                      </TableCell>
                      <TableCell className="text-right max-xl:hidden">{s.total ? pct(s.leidos / s.total) : "—"}</TableCell>
                      <TableCell className="text-right tabular-nums max-2xl:hidden">{s.porComite.size || "—"}</TableCell>
                      <TableCell onClick={(ev) => ev.stopPropagation()}>
                        <MenuFila p={p} onUso={() => abrir(p)} onEditar={() => abrir(p, "editar")} onDuplicar={() => duplicar(p)} onBorrar={() => setBorrar(p)} />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>

            <ul className="divide-y divide-[#f0eef8] md:hidden">
              {visibles.map((p) => {
                const s = de(p.nombre);
                return (
                  <li key={p.id}>
                    <Button type="button" variant="ghost" onClick={() => abrir(p)} className="grid h-auto w-full justify-stretch gap-2 rounded-none px-5 py-4 text-left font-normal">
                      <span className="flex items-center justify-between gap-3">
                        <span className="min-w-0 truncate font-mono text-[13px] font-semibold text-deep">{p.nombre}</span>
                        <Badge variant={ESTADO_BADGE[p.estado]} size="pill" dot>
                          {p.estado}
                        </Badge>
                      </span>
                      <span className="flex items-center gap-3">
                        <span className="text-[15px] font-bold text-deep tabular-nums">{n(s.total)}</span>
                        <span className="text-[12.5px] text-muted-foreground">envíos</span>
                        <span className="ml-auto">
                          <Sparkline datos={s.porDia} />
                        </span>
                      </span>
                    </Button>
                  </li>
                );
              })}
            </ul>
          </TabsContent>

          <TabsContent value="comites" className="mt-4">
            <Table className="table-fixed max-md:hidden [&_td]:py-2.5">
              <TableHeader>
                <TableRow>
                  <TableHead>Comité</TableHead>
                  <TableHead className="w-[100px] text-right">Envíos</TableHead>
                  <TableHead className="w-[34%]">Plantilla más usada</TableHead>
                  <TableHead className="w-[26%] max-lg:hidden">Cuota de {nombreMes(mesActual)}</TableHead>
                  <TableHead className="w-[120px]" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {porComite.map(({ c, total: t, usos, mes, cuota, extra }) => {
                  const top = usos[0];
                  const pc = cuota ? Math.min(100, Math.round((mes / cuota) * 100)) : 0;
                  return (
                    <TableRow key={c.id}>
                      <TableCell>
                        <p className="truncate font-semibold text-deep">{nombreCorto(c.nombre)}</p>
                      </TableCell>
                      <TableCell className="text-right text-[14px] font-bold text-deep tabular-nums">{n(t)}</TableCell>
                      <TableCell>
                        {top ? (
                          <div className="grid gap-1.5">
                            <div className="flex items-baseline justify-between gap-3">
                              <span className="truncate font-mono text-[12.5px] font-semibold text-deep">{top.nombre}</span>
                              <span className="flex-none text-[12.5px] text-muted-foreground tabular-nums">{Math.round((top.v / t) * 100)}%</span>
                            </div>
                            <Progress value={(top.v / t) * 100} tone="primary" className="h-1.5" aria-hidden />
                          </div>
                        ) : (
                          <span className="text-muted-foreground">Sin envíos</span>
                        )}
                      </TableCell>
                      <TableCell className="max-lg:hidden">
                        {cuota ? (
                          <div className="grid gap-1.5">
                            <span className="text-[12.5px] text-muted-foreground">
                              <b className={cn("font-semibold", pc >= 90 ? "text-[#b3122e]" : "text-deep")}>{n(mes)}</b> de {n(cuota)} · {pc}%{extra > 0 && <span className="ml-1.5 font-semibold text-[#0b7a46]">+{n(extra)}</span>}
                            </span>
                            <Progress value={pc} tone={pc >= 90 ? "danger" : pc >= 75 ? "warning" : "primary"} className="h-1.5" aria-label={`${pc}% de la cuota`} />
                          </div>
                        ) : (
                          <span className="text-[12.5px] text-muted-foreground">Prueba gratis · sin mensajes automáticos</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {!c.prueba && (
                          <Button variant="ghost" size="sm" className={cn("h-8 rounded-lg text-primary", pc >= 90 && "bg-[#f3f0ff]")} onClick={() => setRecarga({ comite: c.id })}>
                            <Coins />
                            Recargar
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <ul className="divide-y divide-[#f0eef8] md:hidden">
              {porComite.map(({ c, total: t, usos, mes, cuota }) => (
                <li key={c.id} className="grid gap-1 px-5 py-4">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="truncate font-semibold text-deep">{nombreCorto(c.nombre)}</span>
                    <span className="font-bold text-deep tabular-nums">{n(t)}</span>
                  </span>
                  <span className="truncate text-[12.5px] text-muted-foreground">
                    Más usada: <span className="font-mono">{usos[0]?.nombre ?? "—"}</span>
                  </span>
                  {cuota > 0 && (
                    <>
                      <Progress value={Math.min(100, (mes / cuota) * 100)} tone={mes / cuota >= 0.9 ? "danger" : mes / cuota >= 0.75 ? "warning" : "primary"} className="mt-1 h-1.5" aria-label="Cuota usada" />
                      <span className="mt-1 flex items-center justify-between gap-3 text-[12.5px]">
                        <span className="text-muted-foreground tabular-nums">
                          {n(mes)} de {n(cuota)}
                        </span>
                        <Button variant="ghost" size="sm" className="-mr-2 h-8 rounded-lg text-primary" onClick={() => setRecarga({ comite: c.id })}>
                          <Coins />
                          Recargar
                        </Button>
                      </span>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </TabsContent>
        </Tabs>
      </Card>

      <RecargarDialog
        open={!!recarga}
        onOpenChange={(o) => !o && setRecarga(null)}
        comites={recargables}
        inicial={recarga?.comite}
        uso={usoMes}
        alRecargar={(id, cantidad) => setSumado((s) => ({ ...s, [id]: (s[id] ?? 0) + cantidad }))}
      />

      <Sheet open={!!abierta} onOpenChange={(o) => !o && setAbierta(null)}>
        <SheetContent className="w-full gap-0 overflow-y-auto p-0 sm:max-w-[640px]">
          {abierta && (
            <Detalle
              key={(abierta.id ?? "nueva") + abierta.tab + (abierta.borrador?.id ?? "")}
              plantilla={actual}
              borrador={abierta.borrador ?? null}
              tab={abierta.tab}
              stats={actual ? statsDe(actual) : null}
              periodo={periodo}
              dias={dias}
              enviando={trabajando === "__nueva" || trabajando === "__editar"}
              onGuardar={guardar}
              existentes={plantillas.map((p) => p.nombre)}
            />
          )}
        </SheetContent>
      </Sheet>

      <AlertDialog open={!!borrar} onOpenChange={(o) => !o && setBorrar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <span className="mb-1 grid size-11 place-items-center rounded-full bg-[#fdecef] text-[#c8102e]">
              <Trash2 className="size-5" />
            </span>
            <AlertDialogTitle>
              ¿Eliminar <span className="font-mono text-[16px]">{borrar?.nombre}</span>?
            </AlertDialogTitle>
            <AlertDialogDescription>Se elimina también en Meta. Los envíos que la usan dejan de salir, y Meta no deja reutilizar este nombre por unas 4 semanas.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (!borrar) return;
                ejecutar(`__eliminar_${borrar.id}`, { eliminar: { id: borrar.id, nombre: borrar.nombre } }, "Plantilla eliminada");
              }}
            >
              Eliminar plantilla
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}

function MenuFila({ p, onUso, onEditar, onDuplicar, onBorrar }: { p: Plantilla; onUso: () => void; onEditar: () => void; onDuplicar: () => void; onBorrar: () => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="size-9 rounded-lg" aria-label="Acciones">
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48 rounded-xl">
        <DropdownMenuItem onSelect={onUso}>
          <MessageSquareText /> Ver uso
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!p.cuerpo} onSelect={onEditar}>
          <Pencil /> Editar
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!p.cuerpo} onSelect={onDuplicar}>
          <Copy /> Duplicar
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={onBorrar}>
          <Trash2 /> Eliminar
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
