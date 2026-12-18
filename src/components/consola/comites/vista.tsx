"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowUpDown, ArrowUpRight, Check, ChevronDown, Eye, MessageCircle, MoreHorizontal, Search, Trash2, X } from "lucide-react";
import { CrearComite } from "@/components/crear-comite";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { enlaceWhatsapp, ESTADOS, estadoDe, iniciales, nombrePlan, ORDEN_L, riesgo, type Estado, type Orden } from "@/components/consola/comites/comun";
import { Cuando, Detalle, sePuedeBorrar } from "@/components/consola/comites/detalle";
import { EliminarComite } from "@/components/consola/comites/eliminar-comite";
import { cuando, diasDesde, fechaCorta } from "@/components/consola/comites/tiempo";
import type { ComiteDetalle, MiembroComite } from "@/lib/comites-consola";
import { cn } from "@/lib/utils";

const normal = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export function ComitesVista({ comites, inicial, urlLogin, ahora }: { comites: ComiteDetalle[]; inicial: string; urlLogin: string | null; ahora: number }) {
  const router = useRouter();
  const [filtro, setFiltro] = useState<Estado | null>(null);
  const [q, setQ] = useState(inicial);
  const [orden, setOrden] = useState<Orden>("riesgo");
  const [abierto, setAbierto] = useState<string | null>(null);
  const [borrar, setBorrar] = useState<ComiteDetalle | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const buscar = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 3500);
    return () => clearTimeout(t);
  }, [aviso]);

  // «/» lleva al buscador, salvo que se esté escribiendo en otro campo.
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, [role=dialog]") || e.metaKey || e.ctrlKey) return;
      if (e.key === "/") {
        e.preventDefault();
        buscar.current?.focus();
      }
    };
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, []);

  const conteo = useMemo(() => {
    const c: Record<Estado, number> = { activo: 0, poco: 0, dormido: 0, nunca: 0 };
    comites.forEach((x) => c[estadoDe(x, ahora)]++);
    return c;
  }, [comites, ahora]);
  const sinUso = conteo.dormido + conteo.nunca;

  const lista = useMemo(() => {
    const t = normal(q.trim());
    return comites
      .filter((c) => (!filtro || estadoDe(c, ahora) === filtro) && (!t || normal([c.nombre, c.comuna, c.responsable].filter(Boolean).join(" ")).includes(t)))
      .sort((a, b) => (orden === "riesgo" ? riesgo(b, ahora) - riesgo(a, ahora) : orden === "visita" ? (b.ingreso ?? 0) - (a.ingreso ?? 0) : a.nombre.localeCompare(b.nombre)));
  }, [comites, filtro, q, orden, ahora]);

  const actual = abierto ? comites.find((c) => c.id === abierto) : undefined;

  // La ficha de cada comité es una pantalla propia: el botón Atrás del navegador vuelve a la tabla.
  useEffect(() => {
    const alVolver = () => setAbierto(history.state?.comite ?? null);
    window.addEventListener("popstate", alVolver);
    return () => window.removeEventListener("popstate", alVolver);
  }, []);
  const abrir = (id: string) => {
    history.pushState({ ...history.state, comite: id }, "", `#${id}`);
    setAbierto(id);
    window.scrollTo({ top: 0 });
  };
  const volver = () => {
    if (history.state?.comite) history.back();
    else setAbierto(null);
  };

  const borrado = (c: ComiteDetalle) => {
    setBorrar(null);
    if (abierto === c.id) volver();
    setAviso(`${c.nombre} eliminado`);
    router.refresh();
  };

  return (
    <>
      {actual ? (
        <div className="animate-in fade-in slide-in-from-right-2 duration-200">
          <button type="button" onClick={volver} className="mb-4 flex items-center gap-1.5 rounded-lg py-1 text-[14px] font-medium text-muted-foreground hover:text-deep">
            <ArrowLeft className="size-4" />
            Comités
          </button>
          <div className="overflow-hidden rounded-2xl border border-[#ebe8f7] bg-white shadow-[0_1px_2px_rgb(29_15_134/0.04)]">
            <Detalle c={actual} ahora={ahora} onEliminar={setBorrar} />
          </div>
        </div>
      ) : (
        <>
          <header className="flex flex-wrap items-end gap-4 pt-2 pb-6">
            <div className="min-w-0">
              <h1 className="text-[28px] font-bold tracking-tight text-deep sm:text-[32px]">Comités</h1>
              <p className="mt-0.5 text-[14px] text-muted-foreground">
                {comites.length} {comites.length === 1 ? "comité" : "comités"}
                {sinUso > 0 && (
                  <>
                    {" · "}
                    <span className="font-semibold text-[#b3122e]">{sinUso} sin uso hace más de 20 días</span>
                  </>
                )}
              </p>
            </div>
            <div className="ml-auto flex w-full flex-wrap items-center gap-2 sm:w-auto">
              <CrearComite
                urlLogin={urlLogin}
                conTexto
                claseBoton="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-[14px] font-semibold text-white shadow-[0_6px_16px_-6px_rgb(54_7_243/0.6)] transition-colors hover:bg-[#2c05d1] max-sm:w-full"
              />
            </div>
          </header>

          {/* Estados que filtran */}
          <section aria-label="Actividad de los comités" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {(Object.keys(ESTADOS) as Estado[]).map((k) => {
              const e = ESTADOS[k];
              const on = filtro === k;
              return (
                <button
                  key={k}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setFiltro(on ? null : k)}
                  className={cn("group flex items-start gap-3 rounded-2xl border border-[#ebe8f7] bg-white p-4 text-left outline-none transition-all hover:border-[#cfcbe6] focus-visible:ring-[3px] focus-visible:ring-primary/20", on && "border-primary/60 ring-[3px] ring-primary/15")}
                >
                  <span className={cn("grid size-10 flex-none place-items-center rounded-xl", e.box)}>
                    <e.icon className="size-[18px]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-medium text-muted-foreground">{e.l}</span>
                    <span className="block text-[26px] leading-tight font-bold text-deep">{conteo[k]}</span>
                    <span className="block text-[12px] leading-snug text-muted-foreground max-sm:hidden">{e.hint}</span>
                  </span>
                  {on && <Check className="size-4 flex-none text-primary" />}
                </button>
              );
            })}
          </section>

          {/* Tabla */}
          <div className="mt-5 overflow-hidden rounded-2xl border border-[#ebe8f7] bg-white shadow-[0_1px_2px_rgb(29_15_134/0.04)]">
            <div className="flex flex-wrap items-center gap-2.5 border-b border-[#ebe8f7] px-4 py-3">
              <div className="relative min-w-0 flex-1 sm:w-[340px] sm:flex-none">
                <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input ref={buscar} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Comité, comuna o responsable" aria-label="Buscar comité" className="h-9 pr-9 pl-9" />
                {q ? (
                  <button type="button" aria-label="Limpiar búsqueda" onClick={() => setQ("")} className="absolute top-1/2 right-1.5 grid size-6 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-muted">
                    <X className="size-3.5" />
                  </button>
                ) : (
                  <kbd className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded-md border border-[#ebe8f7] bg-white px-1.5 text-[11px] font-semibold text-muted-foreground max-sm:hidden">/</kbd>
                )}
              </div>
              {filtro && (
                <span className="flex h-7 items-center gap-1.5 rounded-full bg-lav pr-1 pl-2.5 text-[12.5px] font-semibold text-primary">
                  <span className={cn("size-1.5 rounded-full", ESTADOS[filtro].dot)} />
                  {ESTADOS[filtro].l}
                  <button type="button" aria-label="Quitar filtro" onClick={() => setFiltro(null)} className="grid size-5 place-items-center rounded-full hover:bg-black/5">
                    <X className="size-3.5" />
                  </button>
                </span>
              )}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" className="h-9 rounded-lg max-sm:w-full sm:ml-auto">
                    <ArrowUpDown />
                    {ORDEN_L[orden]}
                    <ChevronDown className="opacity-60" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel>Ordenar por</DropdownMenuLabel>
                  {(Object.keys(ORDEN_L) as Orden[]).map((o) => (
                    <DropdownMenuItem key={o} onSelect={() => setOrden(o)}>
                      {ORDEN_L[o]}
                      {orden === o && <Check className="ml-auto text-primary" />}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            {/* Escritorio */}
            <table className="w-full table-fixed text-left max-md:hidden">
              <thead className="bg-[#faf9ff] text-[12.5px]">
                <tr className="border-b border-[#ebe8f7] text-muted-foreground [&>th]:h-11 [&>th]:px-4 [&>th]:font-medium">
                  <th>Comité</th>
                  <th className="w-[170px]">Estado</th>
                  <th className="w-[150px]">Administración</th>
                  <th className="w-[170px] max-xl:hidden">Equipo</th>
                  <th className="w-[130px] max-lg:hidden">Portal socios</th>
                  <th className="w-[110px] max-2xl:hidden">Creada</th>
                  <th className="w-14" />
                </tr>
              </thead>
              <tbody>
                {lista.map((c) => {
                  const e = estadoDe(c, ahora);
                  const sin = diasDesde(c.ingreso, ahora);
                  return (
                    <tr key={c.id} onClick={() => abrir(c.id)} className="group cursor-pointer border-b border-[#ebe8f7] transition-colors last:border-0 hover:bg-[#faf9ff] [&>td]:px-4 [&>td]:py-3">
                      <td>
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="grid size-10 flex-none place-items-center rounded-xl bg-lav text-[13px] font-bold text-primary">{iniciales(c.nombre)}</span>
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={(ev) => {
                                ev.stopPropagation();
                                abrir(c.id);
                              }}
                              className="line-clamp-2 text-left text-[14px] leading-snug font-semibold text-foreground outline-none group-hover:text-primary focus-visible:underline"
                            >
                              {c.nombre}
                            </button>
                            <p className="mt-0.5 truncate text-[12.5px] text-muted-foreground">
                              {[c.comuna, `${c.socios} socios`, `Plan ${nombrePlan(c)}`].filter(Boolean).join(" · ")}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12.5px] font-semibold", ESTADOS[e].box)}>
                          <span className={cn("size-1.5 rounded-full", ESTADOS[e].dot)} />
                          {e === "nunca" ? "Sin estrenar" : e === "activo" ? "Activo" : `${sin} días sin entrar`}
                        </span>
                      </td>
                      <td>
                        <Cuando t={c.admin} ahora={ahora} />
                      </td>
                      <td className="max-xl:hidden">
                        <EquipoMini equipo={c.equipo} />
                      </td>
                      <td className="max-lg:hidden">
                        <p className={cn("text-[13.5px] font-semibold", !c.portal.visitas7 && "font-normal text-muted-foreground")}>{c.portal.visitas7 === 0 ? "Sin visitas" : c.portal.visitas7 === 1 ? "1 visita" : `${c.portal.visitas7} visitas`}</p>
                        <p className="text-[12px] text-muted-foreground">últimos 7 días</p>
                      </td>
                      <td className="max-2xl:hidden">
                        <p className="text-[13.5px]">{fechaCorta(c.desde)}</p>
                        <p className="text-[12px] text-muted-foreground">hace {diasDesde(c.desde, ahora)} días</p>
                      </td>
                      <td onClick={(ev) => ev.stopPropagation()}>
                        <FilaMenu c={c} onAbrir={() => abrir(c.id)} onEliminar={setBorrar} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Móvil */}
            <ul className="divide-y divide-[#ebe8f7] md:hidden">
              {lista.map((c) => {
                const e = estadoDe(c, ahora);
                const sin = diasDesde(c.ingreso, ahora);
                return (
                  <li key={c.id} className="flex items-start gap-3 px-4 py-3.5">
                    <button type="button" onClick={() => abrir(c.id)} className="flex min-w-0 flex-1 items-start gap-3 text-left">
                      <span className="relative flex-none">
                        <span className="grid size-10 place-items-center rounded-xl bg-lav text-[13px] font-bold text-primary">{iniciales(c.nombre)}</span>
                        <span className={cn("absolute -right-0.5 -bottom-0.5 size-3 rounded-full ring-2 ring-white", ESTADOS[e].dot)} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 text-[14px] leading-snug font-semibold">{c.nombre}</span>
                        <span className="block text-[12.5px] text-muted-foreground">{[c.comuna, `${c.socios} socios`].filter(Boolean).join(" · ")}</span>
                        <span className={cn("mt-1 block text-[12.5px] font-semibold", ESTADOS[e].txt)}>{e === "nunca" ? "Sin estrenar" : e === "activo" ? `Activo · ${cuando(c.ingreso, ahora)}` : `${sin} días sin entrar`}</span>
                      </span>
                    </button>
                    <FilaMenu c={c} onAbrir={() => abrir(c.id)} onEliminar={setBorrar} />
                  </li>
                );
              })}
            </ul>

            {lista.length === 0 && (
              <div className="px-4 py-14 text-center text-[13.5px] text-muted-foreground">
                Ningún comité coincide.
                <button
                  type="button"
                  className="mt-1 block w-full font-semibold text-primary"
                  onClick={() => {
                    setQ("");
                    setFiltro(null);
                  }}
                >
                  Quitar filtros
                </button>
              </div>
            )}
          </div>
        </>
      )}

      {aviso && (
        <div role="status" className="fixed bottom-6 left-1/2 z-[60] flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2 rounded-xl bg-deep px-4 py-3 text-[13.5px] font-medium text-white shadow-[0_12px_32px_-8px_rgb(29_15_134/0.55)] animate-in fade-in slide-in-from-bottom-2">
          <Check className="size-4 text-[#5eeab4]" />
          {aviso}
        </div>
      )}

      <EliminarComite c={borrar} ahora={ahora} onCancelar={() => setBorrar(null)} onBorrado={borrado} />
    </>
  );
}

function FilaMenu({ c, onAbrir, onEliminar }: { c: ComiteDetalle; onAbrir: () => void; onEliminar: (c: ComiteDetalle) => void }) {
  const whatsapp = enlaceWhatsapp(c.telefono);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label={`Acciones para ${c.nombre}`} className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground data-[state=open]:bg-muted">
          <MoreHorizontal className="size-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuItem onSelect={onAbrir}>
          <Eye /> Ver detalle
        </DropdownMenuItem>
        {c.slug && (
          <DropdownMenuItem asChild>
            <a href={`https://${c.slug}.facilapr.cl`} target="_blank" rel="noopener noreferrer">
              <ArrowUpRight /> Abrir panel
            </a>
          </DropdownMenuItem>
        )}
        {whatsapp && (
          <DropdownMenuItem asChild>
            <a href={whatsapp} target="_blank" rel="noopener noreferrer">
              <MessageCircle /> Contactar
            </a>
          </DropdownMenuItem>
        )}
        {sePuedeBorrar(c) && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => onEliminar(c)}>
              <Trash2 /> Eliminar comité
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function EquipoMini({ equipo }: { equipo: MiembroComite[] }) {
  const ops = equipo.filter((m) => m.grupo === "operador").length;
  const pend = equipo.filter((m) => m.pendiente).length;
  return (
    <div className="min-w-0">
      <p className="text-[13.5px] font-semibold">
        {equipo.length} {equipo.length === 1 ? "persona" : "personas"}
      </p>
      <p className="truncate text-[12px] text-muted-foreground">
        {ops ? `${ops} ${ops === 1 ? "operador" : "operadores"}` : "Sin operadores"}
        {pend > 0 && <span className="text-[#8a5a00]"> · {pend} sin entrar</span>}
      </p>
    </div>
  );
}
