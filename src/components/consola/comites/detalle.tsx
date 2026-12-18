"use client";

import { useState } from "react";
import { AlertTriangle, ArrowUpRight, ChevronDown, ExternalLink, Globe, HardHat, Layers3, Mail, MapPin, MessageCircle, MoreHorizontal, Phone, ShieldCheck, Trash2, UserRound, Users, MonitorSmartphone } from "lucide-react";
import { SelectorPlanComite } from "@/components/selector-plan-comite";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { enlaceWhatsapp, ESTADOS, estadoDe, GRUPOS_EQUIPO, iniciales, inicialesPersona, nombrePlan, TONO_GRUPO } from "@/components/consola/comites/comun";
import { cuando, diasDesde, fechaCompleta, fechaCorta, fechaCortaDia, fechaLargaDia, mesAnio, mesAnterior, pesos } from "@/components/consola/comites/tiempo";
import type { ComiteDetalle, GrupoEquipo } from "@/lib/comites-consola";
import { cn } from "@/lib/utils";

/** El comité de demostración no se puede borrar. */
export const sePuedeBorrar = (c: Pick<ComiteDetalle, "slug">) => c.slug !== "demostracion";

export function Detalle({ c, ahora, onEliminar, enHoja }: { c: ComiteDetalle; ahora: number; onEliminar: (c: ComiteDetalle) => void; enHoja?: boolean }) {
  const [cambiandoPlan, setCambiandoPlan] = useState(false);
  const e = estadoDe(c, ahora);
  const sinEntrar = diasDesde(c.ingreso, ahora);
  const pct = c.emitidoMes ? Math.round((c.cobradoMes / c.emitidoMes) * 100) : 0;
  const mes = mesAnterior(ahora);
  const portal = c.slug ? `https://${c.slug}.facilapr.cl` : null;
  const whatsapp = enlaceWhatsapp(c.telefono);

  return (
    <div className="@container">
      {/* Cabecera */}
      <div className={cn("flex flex-wrap items-start gap-4 border-b border-[#ebe8f7] p-5 sm:p-6", enHoja && "pr-14")}>
        <span className="grid size-14 flex-none place-items-center rounded-2xl bg-lav text-[18px] font-bold text-primary">{iniciales(c.nombre)}</span>
        <div className="min-w-0 flex-1 basis-[260px]">
          <h2 className="text-[20px] leading-tight font-bold text-deep sm:text-[22px]">{c.nombre}</h2>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px]">
            <span className="rounded-md bg-deep px-2 py-0.5 text-[12px] font-semibold text-white">Plan {nombrePlan(c)}</span>
            <span className={cn("flex items-center gap-1.5 font-semibold", ESTADOS[e].txt)}>
              <span className={cn("size-2 rounded-full", ESTADOS[e].dot)} />
              {e === "nunca" ? "Nunca entró" : e === "activo" ? "Activo" : `${sinEntrar} días sin entrar`}
            </span>
            <span className="text-muted-foreground">Cliente desde {mesAnio(c.desde)}</span>
          </div>
        </div>
        <div className="flex gap-2 max-sm:w-full">
          {(c.correo || whatsapp || c.telefono) && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="h-10 rounded-xl max-sm:flex-1">
                  <MessageCircle />
                  Contactar
                  <ChevronDown className="opacity-60" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel>{c.responsable ?? "Responsable"}</DropdownMenuLabel>
                {c.correo && (
                  <DropdownMenuItem asChild>
                    <a href={`mailto:${c.correo}`}>
                      <Mail /> Enviar correo
                    </a>
                  </DropdownMenuItem>
                )}
                {whatsapp && (
                  <DropdownMenuItem asChild>
                    <a href={whatsapp} target="_blank" rel="noopener noreferrer">
                      <MessageCircle /> WhatsApp
                    </a>
                  </DropdownMenuItem>
                )}
                {c.telefono && (
                  <DropdownMenuItem asChild>
                    <a href={`tel:${c.telefono.replace(/[^\d+]/g, "")}`}>
                      <Phone /> Llamar
                    </a>
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          {portal && (
            <Button asChild className="h-10 rounded-xl max-sm:flex-1">
              <a href={portal} target="_blank" rel="noopener noreferrer">
                Abrir panel
                <ArrowUpRight />
              </a>
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" aria-label="Más acciones" className="size-10 flex-none rounded-xl p-0">
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem onSelect={() => setCambiandoPlan(true)}>
                <Layers3 /> Cambiar plan
              </DropdownMenuItem>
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
        </div>
      </div>

      <Aviso c={c} ahora={ahora} sinEntrar={sinEntrar} whatsapp={whatsapp} onEliminar={onEliminar} />

      {/* Cifras */}
      <dl className="grid grid-cols-2 gap-px border-b border-[#ebe8f7] bg-[#ebe8f7] @[820px]:grid-cols-4">
        <Cifra label="Socios" valor={String(c.socios)} sub={`${c.conPortal} usan el portal`} />
        <Cifra label={`Boletas de ${mes}`} valor={String(c.boletasMes)} sub={c.boletasMes ? `${pesos(c.emitidoMes)} emitido` : "Sin emitir"} />
        <Cifra
          label={`Cobrado en ${mes}`}
          valor={pesos(c.cobradoMes)}
          sub={
            <span className="flex items-center gap-2">
              <span className="relative h-1.5 w-16 overflow-hidden rounded-full bg-muted">
                <span className={cn("absolute inset-y-0 left-0 rounded-full", pct >= 80 ? "bg-[#1faa63]" : pct >= 50 ? "bg-[#e0a100]" : "bg-[#c8102e]")} style={{ width: `${pct}%` }} />
              </span>
              {pct} % de lo emitido
            </span>
          }
        />
        <Cifra label="Cuenta creada" valor={fechaCorta(c.desde)} sub={`hace ${diasDesde(c.desde, ahora)} días`} />
      </dl>

      <EquipoSeccion c={c} ahora={ahora} />

      <div className="grid @[820px]:grid-cols-[1.15fr_1fr]">
        <div className="min-w-0 @[820px]:border-r @[820px]:border-[#ebe8f7]">
          <Seccion titulo="Últimas visitas" nota="Por tipo de usuario">
            <ul className="divide-y divide-[#ebe8f7]">
              <Visita icon={ShieldCheck} rol="Administración" quien={c.responsable ? `${c.responsable}${c.cargo ? ` · ${c.cargo.toLowerCase()}` : ""}` : "Sin responsable"} t={c.admin} ahora={ahora} />
              <Visita icon={HardHat} rol="Operadores" quien={c.operadores.total ? `${c.operadores.activos} de ${c.operadores.total} entraron esta semana` : "No tiene operadores"} t={c.operadores.ultima} ahora={ahora} />
              <Visita icon={Users} rol="Portal de socios" quien={c.portal.visitas7 ? `${c.portal.visitas7} ${c.portal.visitas7 === 1 ? "visita" : "visitas"} en 7 días` : "Sin visitas esta semana"} t={c.portal.ultima} ahora={ahora} />
            </ul>
          </Seccion>
          <Seccion titulo="Uso del sistema" nota="Últimas 5 semanas">
            <MapaUso c={c} ahora={ahora} />
          </Seccion>
        </div>

        <div className="min-w-0">
          <Seccion titulo="Ingresos recientes">
            {c.historial.length ? (
              <ol className="relative space-y-3.5 before:absolute before:inset-y-2 before:left-[15px] before:w-px before:bg-[#e7e4f5]">
                {c.historial.map((h, i) => (
                  <li key={i} className="relative flex items-start gap-3">
                    <span className={cn("relative grid size-[31px] flex-none place-items-center rounded-full ring-4 ring-white", h.rol === "admin" ? "bg-lav text-primary" : h.rol === "operador" ? "bg-[#fff1d6] text-[#8a5a00]" : "bg-[#e3f9ee] text-[#0b7a46]")}>
                      {h.rol === "admin" ? <ShieldCheck className="size-3.5" /> : h.rol === "operador" ? <HardHat className="size-3.5" /> : <UserRound className="size-3.5" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-baseline justify-between gap-x-2 text-[13.5px]">
                        <span className="font-semibold">{h.quien}</span>
                        <span className="text-[12.5px] text-muted-foreground">{cuando(h.t, ahora)}</span>
                      </p>
                      <p className="flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
                        <MonitorSmartphone className="size-3.5" />
                        {h.disp}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="rounded-xl bg-lav/60 px-4 py-6 text-center">
                <p className="text-[14px] font-semibold text-deep">Todavía nadie ha entrado</p>
                <p className="mt-1 text-[13px] text-muted-foreground">La cuenta se creó el {fechaCorta(c.desde)}.</p>
              </div>
            )}
          </Seccion>

          <Seccion titulo="Responsable">
            <p className="text-[14px] font-semibold">
              {c.responsable ?? "Sin responsable"}
              {c.cargo && <span className="font-normal text-muted-foreground"> · {c.cargo}</span>}
            </p>
            <ul className="mt-2 space-y-1.5 text-[13.5px]">
              {c.correo && (
                <Dato icon={Mail}>
                  <a href={`mailto:${c.correo}`} className="hover:underline">
                    {c.correo}
                  </a>
                </Dato>
              )}
              {c.telefono && <Dato icon={Phone}>{c.telefono}</Dato>}
            </ul>
          </Seccion>

          <Seccion titulo="Cuenta" ultima>
            <ul className="space-y-1.5 text-[13.5px]">
              <Dato icon={Globe}>
                {portal ? (
                  <a href={portal} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-primary no-underline hover:underline">
                    {c.slug}.facilapr.cl
                    <ExternalLink className="size-3" />
                  </a>
                ) : (
                  "Sin dirección"
                )}
              </Dato>
              {c.comuna && <Dato icon={MapPin}>{c.comuna}</Dato>}
            </ul>
            <div className="mt-3">
              {cambiandoPlan ? (
                <SelectorPlanComite aprId={c.id} planActual={c.enPrueba ? "PREMIUM" : c.plan} />
              ) : (
                <Button variant="outline" className="h-9 rounded-lg" onClick={() => setCambiandoPlan(true)}>
                  Cambiar plan
                </Button>
              )}
            </div>
          </Seccion>
        </div>
      </div>
    </div>
  );
}

function Aviso({ c, ahora, sinEntrar, whatsapp, onEliminar }: { c: ComiteDetalle; ahora: number; sinEntrar: number | null; whatsapp: string | null; onEliminar: (c: ComiteDetalle) => void }) {
  const e = estadoDe(c, ahora);
  if (e === "activo") return null;
  const creada = diasDesde(c.desde, ahora)!;
  const texto = e === "nunca" ? `Cuenta creada hace ${creada} días y nadie ha entrado` : e === "dormido" ? `Nadie del comité entra hace ${sinEntrar} días` : `Bajó su uso: ${sinEntrar} días sin entrar`;
  const fuerte = e !== "poco";
  const boton = "rounded-lg bg-white px-3 py-1.5 text-[12.5px] shadow-[0_1px_2px_rgb(0_0_0/0.06)] hover:bg-white/80";
  return (
    <div className="border-b border-[#ebe8f7] px-5 py-3 sm:px-6">
      <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl px-3.5 py-2.5 text-[13.5px] font-semibold", fuerte ? "bg-[#fdecef] text-[#b3122e]" : "bg-[#fff1d6] text-[#8a5a00]")}>
        <AlertTriangle className="size-4 flex-none" />
        <span className="min-w-0 flex-1">{texto}</span>
        <span className="flex gap-1.5">
          {whatsapp ? (
            <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={boton}>
              Contactar
            </a>
          ) : c.correo ? (
            <a href={`mailto:${c.correo}`} className={boton}>
              Contactar
            </a>
          ) : null}
          {fuerte && sePuedeBorrar(c) && (
            <button type="button" onClick={() => onEliminar(c)} className="flex items-center gap-1.5 rounded-lg bg-[#c8102e] px-3 py-1.5 text-[12.5px] text-white shadow-[0_1px_2px_rgb(0_0_0/0.06)] hover:bg-[#a90d27]">
              <Trash2 className="size-3.5" />
              Eliminar
            </button>
          )}
        </span>
      </div>
    </div>
  );
}

export function Cuando({ t, sub, ahora }: { t: number | null; sub?: string; ahora: number }) {
  const d = diasDesde(t, ahora);
  const tono = d === null ? "text-muted-foreground" : d <= 7 ? "text-[#0b7a46]" : d <= 20 ? "text-[#8a5a00]" : "text-[#b3122e]";
  return (
    <div className="min-w-0">
      <p className={cn("text-[13.5px] font-semibold first-letter:uppercase", tono)}>{cuando(t, ahora)}</p>
      <p className="truncate text-[12px] text-muted-foreground">{sub ?? (t !== null ? fechaCompleta(t) : "Sin ingresos")}</p>
    </div>
  );
}
function EquipoSeccion({ c, ahora }: { c: ComiteDetalle; ahora: number }) {
  const [grupo, setGrupo] = useState<GrupoEquipo | null>(null);
  const lista = c.equipo.filter((m) => !grupo || m.grupo === grupo);
  const pend = c.equipo.filter((m) => m.pendiente).length;
  const chip = (activo: boolean) => cn("h-8 rounded-full border border-[#ebe8f7] px-3 text-[12.5px] font-medium transition-colors", activo ? "border-primary bg-[#f6f3ff] font-semibold text-primary" : "hover:bg-[#faf9ff]");
  return (
    <section className="border-b border-[#ebe8f7] px-5 py-5 sm:px-6">
      <div className="mb-3 flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <h3 className="text-[14.5px] font-bold">Equipo</h3>
        <span className="text-[12.5px] text-muted-foreground">
          {c.equipo.length} {c.equipo.length === 1 ? "persona con acceso" : "personas con acceso"}
          {pend > 0 && (
            <>
              {" · "}
              <span className="font-semibold text-[#8a5a00]">{pend === 1 ? "1 nunca ha entrado" : `${pend} nunca han entrado`}</span>
            </>
          )}
        </span>
      </div>

      {c.equipo.length === 0 ? (
        <p className="text-[13px] text-muted-foreground">Nadie tiene acceso todavía.</p>
      ) : (
        <>
          <div role="group" aria-label="Filtrar por cargo" className="mb-3 flex flex-wrap gap-1.5">
            <button type="button" aria-pressed={!grupo} onClick={() => setGrupo(null)} className={chip(!grupo)}>
              Todos <span className="opacity-70">{c.equipo.length}</span>
            </button>
            {GRUPOS_EQUIPO.map(({ k, l }) => {
              const n = c.equipo.filter((m) => m.grupo === k).length;
              return (
                <button key={k} type="button" aria-pressed={grupo === k} disabled={!n} onClick={() => setGrupo(grupo === k ? null : k)} className={cn(chip(grupo === k), "disabled:opacity-45 disabled:hover:bg-transparent")}>
                  {l} <span className="opacity-70">{n}</span>
                </button>
              );
            })}
          </div>

          <ul className="grid gap-2 @[820px]:grid-cols-2 @[1180px]:grid-cols-3">
            {lista.map((m, i) => (
              <li key={i} className="flex min-w-0 items-center gap-3 rounded-xl border border-[#ebe8f7] px-3.5 py-2.5">
                <span className={cn("grid size-9 flex-none place-items-center rounded-full text-[12px] font-bold", m.pendiente ? "bg-muted text-muted-foreground" : TONO_GRUPO[m.grupo])}>{inicialesPersona(m.nombre)}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-semibold">{m.nombre}</p>
                  <p className="truncate text-[12.5px] text-muted-foreground">
                    {m.cargo}
                    {m.pendiente && <span className="font-semibold text-[#8a5a00]"> · Nunca entró</span>}
                  </p>
                </div>
                {!m.pendiente && (
                  <div className="flex-none text-right">
                    <Cuando t={m.ultimo} ahora={ahora} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function Cifra({ label, valor, sub }: { label: string; valor: string; sub: React.ReactNode }) {
  return (
    <div className="min-w-0 bg-white px-5 py-4 sm:px-6">
      <dt className="text-[13px] text-muted-foreground first-letter:uppercase">{label}</dt>
      <dd className="mt-0.5 text-[22px] leading-tight font-bold text-deep">{valor}</dd>
      <dd className="mt-1 text-[12.5px] text-muted-foreground">{sub}</dd>
    </div>
  );
}

function Seccion({ titulo, nota, children, ultima }: { titulo: string; nota?: string; children: React.ReactNode; ultima?: boolean }) {
  return (
    <section className={cn("px-5 py-5 sm:px-6", !ultima && "border-b border-[#ebe8f7]")}>
      <h3 className="mb-3 flex items-baseline gap-2 text-[14.5px] font-bold">
        {titulo}
        {nota && <span className="text-[12.5px] font-normal text-muted-foreground">{nota}</span>}
      </h3>
      {children}
    </section>
  );
}

function Dato({ icon: Icon, children }: { icon: typeof Mail; children: React.ReactNode }) {
  return (
    <li className="flex min-w-0 items-center gap-2">
      <Icon className="size-4 flex-none text-muted-foreground" />
      <span className="min-w-0 truncate">{children}</span>
    </li>
  );
}

function Visita({ icon: Icon, rol, quien, t, ahora }: { icon: typeof Mail; rol: string; quien: string; t: number | null; ahora: number }) {
  const d = diasDesde(t, ahora);
  const tono = d === null ? "text-muted-foreground" : d <= 7 ? "text-[#0b7a46]" : d <= 20 ? "text-[#8a5a00]" : "text-[#b3122e]";
  return (
    <li className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
      <span className="grid size-9 flex-none place-items-center rounded-xl bg-lav text-primary">
        <Icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13.5px] font-semibold">{rol}</p>
        <p className="truncate text-[12.5px] text-muted-foreground">{quien}</p>
      </div>
      <div className="flex-none text-right">
        <p className={cn("text-[13.5px] font-semibold first-letter:uppercase", tono)}>{cuando(t, ahora)}</p>
        {t !== null && <p className="text-[11.5px] text-muted-foreground">{fechaCompleta(t)}</p>}
      </div>
    </li>
  );
}

function MapaUso({ c, ahora }: { c: ComiteDetalle; ahora: number }) {
  const semanas = Array.from({ length: 5 }, (_, i) => c.uso.slice(i * 7, i * 7 + 7));
  const dias = c.uso.filter((u) => u.ingresos > 0).length;
  const max = Math.max(1, ...c.uso.map((u) => u.ingresos));
  const nivel = (n: number) => (n < 0 ? "border border-dashed border-[#e7e4f5] bg-transparent" : n === 0 ? "bg-[#f1effe]" : n / max < 0.34 ? "bg-[#c9bdfc]" : n / max < 0.67 ? "bg-[#8a6cf8]" : "bg-primary");
  const esHoy = (dia: string) => diasDesde(Date.parse(`${dia}T12:00:00Z`), ahora) === 0;

  return (
    <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
      <div className="grid grid-cols-[44px_repeat(7,26px)] gap-1.5 text-center sm:grid-cols-[48px_repeat(7,28px)]">
        <span />
        {["L", "M", "M", "J", "V", "S", "D"].map((d, i) => (
          <span key={i} className="text-[11px] font-medium text-muted-foreground">
            {d}
          </span>
        ))}
        {semanas.map((s, i) => (
          <div key={i} className="contents">
            <span className="self-center text-right text-[11px] whitespace-nowrap text-muted-foreground">{fechaCortaDia(s[0].dia)}</span>
            {s.map((u) => (
              <Tooltip key={u.dia}>
                <TooltipTrigger asChild>
                  <span
                    tabIndex={u.ingresos < 0 ? -1 : 0}
                    aria-label={`${fechaLargaDia(u.dia)}: ${u.ingresos > 0 ? `${u.ingresos} ingresos` : "sin uso"}`}
                    className={cn("aspect-square rounded-md outline-none focus-visible:ring-2 focus-visible:ring-primary/40", nivel(u.ingresos), esHoy(u.dia) && "ring-2 ring-deep ring-offset-1")}
                  />
                </TooltipTrigger>
                {u.ingresos >= 0 && (
                  <TooltipContent>
                    <span className="font-semibold first-letter:uppercase">{fechaLargaDia(u.dia)}</span>
                    {" · "}
                    {u.ingresos > 0 ? `${u.ingresos} ${u.ingresos === 1 ? "ingreso" : "ingresos"}${u.lecturas ? ` · ${u.lecturas} lecturas` : ""}` : u.lecturas ? `${u.lecturas} lecturas` : "Sin uso"}
                  </TooltipContent>
                )}
              </Tooltip>
            ))}
          </div>
        ))}
      </div>
      <div className="pb-1">
        <p className="text-[30px] leading-none font-bold text-deep">{dias}</p>
        <p className="mt-1 text-[12.5px] text-muted-foreground">días con ingresos</p>
        <div className="mt-3 flex items-center gap-1 text-[11.5px] text-muted-foreground">
          Menos
          {["bg-[#f1effe]", "bg-[#c9bdfc]", "bg-[#8a6cf8]", "bg-primary"].map((b) => (
            <span key={b} className={cn("size-3 rounded-[4px]", b)} />
          ))}
          Más
        </div>
      </div>
    </div>
  );
}
