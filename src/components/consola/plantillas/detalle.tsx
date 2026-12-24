"use client";

import { useState } from "react";
import { AlertTriangle, Braces, Clock3, Loader2, MessageSquareText, Plus, Send, Users, X } from "lucide-react";

import type { BotonPlantilla, EncabezadoPlantilla } from "@/app/(panel)/facilapr/plantillas/acciones";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import { ESTADO_BADGE, LIMITES, fechaCorta, n, nombreCorto, ordenarBotones, pct, variables, type Plantilla } from "./comun";
import { Contador, ICONO_BOTON, Mini, NOMBRE_BOTON, Seccion, VistaPrevia } from "./piezas";

export type StatsPlantilla = { total: number; entregados: number; leidos: number; porDia: number[]; porComite: { id: string; nombre: string; v: number }[] };

/** Lo que el formulario manda a guardar. `encabezado` va vacío si la plantilla ya trae uno con archivo: ese se conserva. */
export type ValoresPlantilla = {
  nombre: string;
  categoria: "UTILITY" | "MARKETING";
  cuerpo: string;
  ejemplos: string[];
  encabezado?: EncabezadoPlantilla;
  pie: string;
  botones: BotonPlantilla[];
};

type Tab = "uso" | "editar";

export function Detalle({
  plantilla,
  borrador,
  tab,
  stats,
  periodo,
  dias,
  enviando,
  onGuardar,
  existentes,
}: {
  plantilla: Plantilla | null;
  /** Una copia para empezar una plantilla nueva a partir de otra. */
  borrador: Plantilla | null;
  tab: Tab;
  stats: StatsPlantilla | null;
  periodo: number;
  /** Los días del periodo que se mira. */
  dias: string[];
  enviando: boolean;
  onGuardar: (v: ValoresPlantilla, nueva: boolean) => void;
  existentes: string[];
}) {
  const nueva = !plantilla;
  return (
    <>
      <SheetHeader className="gap-2 border-b border-[#efecf9] bg-[#faf9ff] px-6 pt-6 pb-5">
        <div className="flex flex-wrap items-center gap-2 pr-10">
          {plantilla && (
            <>
              <Badge variant={ESTADO_BADGE[plantilla.estado]} size="pill" dot>
                {plantilla.estado}
              </Badge>
              <Badge variant={plantilla.categoria === "Marketing" ? "info" : "muted"} size="pill">
                {plantilla.categoria}
              </Badge>
              <span className="text-[12.5px] text-muted-foreground">{plantilla.idioma}</span>
            </>
          )}
        </div>
        <SheetTitle className={cn("text-[20px]", !nueva && "font-mono text-[18px]")}>{nueva ? "Nueva plantilla" : plantilla.nombre}</SheetTitle>
        <SheetDescription>{nueva ? "Meta la revisa antes de usarla." : "Los cambios los revisa Meta de nuevo."}</SheetDescription>
      </SheetHeader>

      {nueva ? (
        <div className="p-6">
          <Editor plantilla={borrador} nueva enviando={enviando} onGuardar={onGuardar} existentes={existentes} />
        </div>
      ) : (
        <Tabs defaultValue={tab} className="p-6">
          <TabsList variant="segmented" className="mb-5">
            <TabsTrigger value="uso">Uso</TabsTrigger>
            <TabsTrigger value="editar">Editar</TabsTrigger>
          </TabsList>
          <TabsContent value="uso">
            <Uso plantilla={plantilla} stats={stats!} periodo={periodo} dias={dias} />
          </TabsContent>
          <TabsContent value="editar">
            <Editor plantilla={plantilla} nueva={false} enviando={enviando} onGuardar={onGuardar} existentes={existentes} />
          </TabsContent>
        </Tabs>
      )}
    </>
  );
}

function Uso({ plantilla, stats, periodo, dias }: { plantilla: Plantilla; stats: StatsPlantilla; periodo: number; dias: string[] }) {
  if (!stats.total) {
    return (
      <div className="grid gap-6">
        <div className="grid place-items-center rounded-2xl border border-dashed border-[#e4def9] bg-[#fcfbff] px-6 py-12 text-center">
          <MessageSquareText className="size-8 text-primary" />
          <p className="mt-3 font-semibold text-deep">Sin envíos en los últimos {periodo} días</p>
          <p className="mt-1 max-w-[340px] text-[13px] text-muted-foreground">
            {plantilla.estado === "Aprobada" ? "Ningún comité la ha usado. Revisa si la reemplaza otra versión." : "Los comités podrán usarla cuando Meta la apruebe."}
          </p>
        </div>
        {plantilla.cuerpo && <Preview plantilla={plantilla} />}
      </div>
    );
  }
  const max = Math.max(...stats.porComite.map((f) => f.v), 1);
  const maxDia = Math.max(...stats.porDia, 1);
  return (
    <div className="grid gap-6">
      <div className="grid grid-cols-3 gap-3">
        <Mini titulo="Envíos" valor={n(stats.total)} />
        <Mini titulo="Leídos" valor={pct(stats.leidos / stats.total)} />
        <Mini titulo="Comités" valor={String(stats.porComite.length)} />
      </div>

      <section>
        <h3 className="mb-3 text-[14px] font-bold text-deep">Por día</h3>
        <div className="flex h-24 items-end gap-[2px] rounded-xl bg-[#fcfbff] p-2">
          {stats.porDia.map((v, i) => (
            <span key={i} title={`${fechaCorta(dias[i])}: ${n(v)}`} className={cn("flex-1 rounded-t-[3px]", v ? "bg-primary" : "bg-[#ebe8f7]")} style={{ height: v ? `max(3px, ${(v / maxDia) * 100}%)` : 2 }} />
          ))}
        </div>
        <div className="mt-1.5 flex justify-between text-[11.5px] text-muted-foreground">
          <span>{fechaCorta(dias[0])}</span>
          <span>Hoy</span>
        </div>
      </section>

      <section>
        <h3 className="mb-3 text-[14px] font-bold text-deep">Comités que la usan</h3>
        <ul className="grid gap-3">
          {stats.porComite.map((c) => (
            <li key={c.id} className="grid grid-cols-[132px_1fr_56px] items-center gap-3 text-[13px]">
              <span className="truncate font-semibold text-deep">{nombreCorto(c.nombre)}</span>
              <span className="h-2.5 overflow-hidden rounded-full bg-lav">
                <span className="block h-full rounded-full bg-primary" style={{ width: `${(c.v / max) * 100}%` }} />
              </span>
              <span className="text-right font-semibold text-deep tabular-nums">{n(c.v)}</span>
            </li>
          ))}
        </ul>
      </section>

      {plantilla.cuerpo && <Preview plantilla={plantilla} />}
    </div>
  );
}

function Preview({ plantilla }: { plantilla: Plantilla }) {
  return (
    <section>
      <h3 className="mb-3 text-[14px] font-bold text-deep">Así lo ve el socio</h3>
      <VistaPrevia cuerpo={plantilla.cuerpo!} ejemplos={plantilla.ejemplos} encabezado={plantilla.encabezado} pie={plantilla.pie} botones={plantilla.botones} />
    </section>
  );
}

function Editor({
  plantilla,
  nueva,
  enviando,
  onGuardar,
  existentes,
}: {
  plantilla: Plantilla | null;
  nueva: boolean;
  enviando: boolean;
  onGuardar: (v: ValoresPlantilla, nueva: boolean) => void;
  existentes: string[];
}) {
  const [nombre, setNombre] = useState("");
  const [categoria, setCategoria] = useState<"UTILITY" | "MARKETING">(plantilla?.categoria === "Marketing" ? "MARKETING" : "UTILITY");
  const [cuerpo, setCuerpo] = useState(plantilla?.cuerpo ?? "");
  const [ejemplos, setEjemplos] = useState<string[]>(plantilla?.ejemplos ?? []);
  // Un encabezado con imagen, video o PDF no se puede rehacer desde aquí: se conserva como está.
  const conMedio = !nueva && !!plantilla && ["imagen", "video", "documento"].includes(plantilla.encabezado.tipo);
  const [encabezado, setEncabezado] = useState<EncabezadoPlantilla>(conMedio || !plantilla ? { tipo: "ninguno" } : plantilla.encabezado);
  const [pie, setPie] = useState(plantilla?.pie ?? "");
  const [botones, setBotones] = useState<BotonPlantilla[]>(plantilla?.botones ?? []);
  const vars = variables(cuerpo);

  const nombreOk = /^[a-z0-9_]{3,60}$/.test(nombre);
  const nombreRepetido = existentes.includes(nombre);
  const faltanEjemplos = vars.some((v) => !ejemplos[v - 1]?.trim());

  const cuenta = (t: BotonPlantilla["tipo"]) => botones.filter((b) => b.tipo === t).length;
  const puedeAgregar = (t: BotonPlantilla["tipo"]) =>
    botones.length < LIMITES.total && (t === "enlace" ? cuenta("enlace") < LIMITES.enlace : t === "llamar" ? cuenta("llamar") < LIMITES.llamar : t === "copiar" ? cuenta("copiar") < LIMITES.copiar : true);

  const errorBoton = (b: BotonPlantilla): string | null => {
    if (b.tipo !== "copiar" && !b.texto.trim()) return "Escribe el texto del botón.";
    if (b.tipo === "enlace") {
      if (!/^https:\/\/\S+\.\S+/.test(b.url)) return "La dirección debe empezar con https://";
      if (b.dinamico && !b.url.endsWith("{{1}}")) return "En un enlace dinámico, {{1}} va al final.";
      if (b.dinamico && !b.ejemplo?.trim()) return "Agrega un ejemplo para la parte variable.";
    }
    if (b.tipo === "llamar" && b.telefono.replace(/\D/g, "").length < 11) return "Incluye el código de país: +56 9 …";
    if (b.tipo === "copiar" && !b.ejemplo.trim()) return "Agrega un código de ejemplo.";
    return null;
  };
  const botonesOk = botones.every((b) => !errorBoton(b));
  const encabezadoOk = encabezado.tipo !== "texto" || !!encabezado.texto.trim();

  const firma = (x: { cuerpo: string; ejemplos: string[]; encabezado: EncabezadoPlantilla; pie: string; botones: BotonPlantilla[] }) =>
    JSON.stringify([x.cuerpo, variables(x.cuerpo).map((v) => x.ejemplos[v - 1] ?? ""), x.encabezado, x.pie.trim(), x.botones]);
  const cambio = !!plantilla && !nueva && firma({ cuerpo, ejemplos, encabezado, pie, botones }) !== firma({ cuerpo: plantilla.cuerpo ?? "", ejemplos: plantilla.ejemplos, encabezado: conMedio ? { tipo: "ninguno" } : plantilla.encabezado, pie: plantilla.pie ?? "", botones: plantilla.botones });
  const puede = !enviando && cuerpo.trim().length > 0 && !faltanEjemplos && botonesOk && encabezadoOk && (nueva ? nombreOk && !nombreRepetido : cambio);

  const insertar = () => setCuerpo((c) => `${c}{{${(vars.at(-1) ?? 0) + 1}}}`);
  const setBoton = (i: number, b: BotonPlantilla) => setBotones((prev) => prev.map((x, k) => (k === i ? b : x)));
  const agregar = (t: BotonPlantilla["tipo"]) =>
    setBotones((prev) => [
      ...prev,
      t === "respuesta"
        ? { tipo: "respuesta", texto: "" }
        : t === "enlace"
          ? { tipo: "enlace", texto: "", url: "https://facilapr.cl/", dinamico: false }
          : t === "llamar"
            ? { tipo: "llamar", texto: "Llamar al comité", telefono: "+56 9 " }
            : { tipo: "copiar", ejemplo: "" },
    ]);

  return (
    <form
      className="grid gap-6"
      onSubmit={(ev) => {
        ev.preventDefault();
        if (!puede) return;
        onGuardar(
          {
            nombre,
            categoria,
            cuerpo,
            ejemplos: vars.map((v) => ejemplos[v - 1] ?? ""),
            encabezado: conMedio ? undefined : encabezado,
            pie: pie.trim(),
            botones: ordenarBotones(botones),
          },
          nueva,
        );
      }}
    >
      {plantilla?.estado === "Rechazada" && plantilla.motivo && !nueva && (
        <div className="flex gap-3 rounded-2xl bg-[#fdecef] px-4 py-3 text-[13px] text-[#8f0f24]">
          <AlertTriangle className="mt-0.5 size-4 flex-none" />
          <div>
            <p className="font-semibold">Meta la rechazó</p>
            <p>{plantilla.motivo}</p>
          </div>
        </div>
      )}

      {nueva && (
        <div className="grid items-start gap-4 sm:grid-cols-[1fr_auto]">
          <div className="grid gap-2">
            <Label htmlFor="pl-nombre">Nombre</Label>
            <Input
              id="pl-nombre"
              value={nombre}
              onChange={(e) => setNombre(e.target.value.toLowerCase().replace(/\s+/g, "_"))}
              placeholder="aviso_corte_agua"
              aria-invalid={(!!nombre && !nombreOk) || nombreRepetido || undefined}
              className="h-11 rounded-xl font-mono"
            />
            <p className={cn("text-[12px]", nombreRepetido ? "text-[#b3122e]" : "text-muted-foreground")}>{nombreRepetido ? "Ya existe una plantilla con ese nombre." : "Solo minúsculas, números y guion bajo."}</p>
          </div>
          <div className="grid gap-2">
            <Label>Categoría</Label>
            <ToggleGroup type="single" variant="segmented" value={categoria} onValueChange={(v) => v && setCategoria(v as "UTILITY" | "MARKETING")} aria-label="Categoría" className="h-11">
              <ToggleGroupItem value="UTILITY">Utilidad</ToggleGroupItem>
              <ToggleGroupItem value="MARKETING">Marketing</ToggleGroupItem>
            </ToggleGroup>
          </div>
        </div>
      )}

      <Seccion titulo="Encabezado" opcional>
        {conMedio ? (
          <p className="rounded-xl bg-[#faf9ff] px-4 py-3 text-[13px] text-muted-foreground">Tiene un encabezado con {plantilla!.encabezado.tipo === "documento" ? "PDF" : plantilla!.encabezado.tipo}. Se conserva como está.</p>
        ) : (
          <>
            <ToggleGroup
              type="single"
              variant="segmented"
              value={encabezado.tipo}
              onValueChange={(v) => v && setEncabezado(v === "texto" ? { tipo: "texto", texto: "" } : { tipo: "ninguno" })}
              aria-label="Tipo de encabezado"
            >
              <ToggleGroupItem value="ninguno">Ninguno</ToggleGroupItem>
              <ToggleGroupItem value="texto">Texto</ToggleGroupItem>
            </ToggleGroup>
            {encabezado.tipo === "texto" && (
              <Contador valor={encabezado.texto} max={LIMITES.encabezado}>
                <Input
                  value={encabezado.texto}
                  onChange={(e) => setEncabezado({ tipo: "texto", texto: e.target.value.replace(/\{\{|\}\}/g, "").slice(0, LIMITES.encabezado) })}
                  placeholder="Ej: Aviso de corte"
                  aria-label="Texto del encabezado"
                  className="h-10 rounded-xl"
                />
              </Contador>
            )}
          </>
        )}
      </Seccion>

      <Seccion titulo="Mensaje">
        <Contador valor={cuerpo} max={1024}>
          <Textarea id="pl-cuerpo" value={cuerpo} onChange={(e) => setCuerpo(e.target.value.slice(0, 1024))} placeholder="Hola {{1}}, …" rows={6} aria-label="Mensaje" className="min-h-[140px] text-[14px]" />
        </Contador>
        <div>
          <Button type="button" variant="soft" size="sm" className="rounded-lg" onClick={insertar}>
            <Braces />
            Agregar variable {`{{${(vars.at(-1) ?? 0) + 1}}}`}
          </Button>
        </div>
        {vars.length > 0 && (
          <div className="grid gap-2">
            <p className="text-[12px] text-muted-foreground">Ejemplos para Meta</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {vars.map((v) => (
                <div key={v} className="relative">
                  <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 font-mono text-[12px] text-muted-foreground">{`{{${v}}}`}</span>
                  <Input
                    value={ejemplos[v - 1] ?? ""}
                    onChange={(e) =>
                      setEjemplos((prev) => {
                        const nx = [...prev];
                        nx[v - 1] = e.target.value;
                        return nx;
                      })
                    }
                    aria-label={`Ejemplo para la variable ${v}`}
                    className="h-10 rounded-xl pl-[58px]"
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </Seccion>

      <Seccion titulo="Pie de mensaje" opcional>
        <Contador valor={pie} max={LIMITES.pie}>
          <Input value={pie} onChange={(e) => setPie(e.target.value.replace(/\{\{|\}\}/g, "").slice(0, LIMITES.pie))} placeholder="Ej: FacilAPR · Agua potable rural" aria-label="Pie de mensaje" className="h-10 rounded-xl" />
        </Contador>
      </Seccion>

      <Seccion titulo="Botones" opcional extra={<span className="text-[12px] text-muted-foreground tabular-nums">{botones.length} / {LIMITES.total}</span>}>
        {botones.length > 0 && (
          <ul className="grid gap-2.5">
            {botones.map((b, i) => {
              const Icon = ICONO_BOTON[b.tipo];
              const err = errorBoton(b);
              return (
                <li key={i} className="grid gap-2.5 rounded-2xl border border-[#ebe7fb] bg-white p-3">
                  <div className="flex items-center gap-2">
                    <span className="grid size-7 flex-none place-items-center rounded-lg bg-lav text-primary">
                      <Icon className="size-3.5" />
                    </span>
                    <span className="text-[13px] font-semibold text-deep">{NOMBRE_BOTON[b.tipo]}</span>
                    <Button type="button" variant="ghost" size="icon" className="ml-auto size-8 rounded-lg text-[#8a85a8] hover:text-[#c8102e]" aria-label="Quitar botón" onClick={() => setBotones((prev) => prev.filter((_, k) => k !== i))}>
                      <X />
                    </Button>
                  </div>
                  {b.tipo !== "copiar" && (
                    <Contador valor={b.texto} max={LIMITES.textoBoton}>
                      <Input
                        value={b.texto}
                        onChange={(e) => setBoton(i, { ...b, texto: e.target.value.slice(0, LIMITES.textoBoton) })}
                        placeholder={b.tipo === "respuesta" ? "Ej: Ya pagué" : b.tipo === "enlace" ? "Ej: Ver y pagar" : "Ej: Llamar al comité"}
                        aria-label="Texto del botón"
                        className="h-10 rounded-xl"
                      />
                    </Contador>
                  )}
                  {b.tipo === "enlace" && (
                    <>
                      <ToggleGroup
                        type="single"
                        variant="segmented"
                        value={b.dinamico ? "dinamico" : "fijo"}
                        onValueChange={(v) => {
                          if (!v) return;
                          const dinamico = v === "dinamico";
                          const base = b.url.replace(/\{\{1\}\}$/, "");
                          setBoton(i, { ...b, dinamico, url: dinamico ? `${base.endsWith("/") ? base : base + "/"}{{1}}` : base });
                        }}
                        aria-label="Tipo de enlace"
                      >
                        <ToggleGroupItem value="fijo">Fijo</ToggleGroupItem>
                        <ToggleGroupItem value="dinamico">Dinámico</ToggleGroupItem>
                      </ToggleGroup>
                      <Input value={b.url} onChange={(e) => setBoton(i, { ...b, url: e.target.value })} aria-label="Dirección del enlace" className="h-10 rounded-xl font-mono text-[13px]" />
                      {b.dinamico && (
                        <div className="grid gap-1.5">
                          <p className="text-[12px] text-muted-foreground">
                            <span className="font-mono">{"{{1}}"}</span> cambia en cada envío (ej: código de boleta)
                          </p>
                          <Input value={b.ejemplo ?? ""} onChange={(e) => setBoton(i, { ...b, ejemplo: e.target.value })} placeholder="Ejemplo: X7K2" aria-label="Ejemplo de la parte variable" className="h-10 rounded-xl font-mono text-[13px]" />
                        </div>
                      )}
                    </>
                  )}
                  {b.tipo === "llamar" && <Input value={b.telefono} onChange={(e) => setBoton(i, { ...b, telefono: e.target.value })} inputMode="tel" aria-label="Número de teléfono" className="h-10 rounded-xl tabular-nums" />}
                  {b.tipo === "copiar" && <Input value={b.ejemplo} onChange={(e) => setBoton(i, { ...b, ejemplo: e.target.value.slice(0, 15) })} placeholder="Código de ejemplo, ej: CONV2026" aria-label="Código de ejemplo" className="h-10 rounded-xl font-mono" />}
                  {err && <p className="text-[12px] text-[#b3122e]">{err}</p>}
                </li>
              );
            })}
          </ul>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="soft" size="sm" className="w-fit rounded-lg" disabled={botones.length >= LIMITES.total}>
              <Plus />
              Agregar botón
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64 rounded-xl">
            {(["respuesta", "enlace", "llamar", "copiar"] as const).map((t) => {
              const Icon = ICONO_BOTON[t];
              const limite = t === "enlace" ? "máx. 2" : t === "llamar" || t === "copiar" ? "máx. 1" : "hasta 10";
              return (
                <DropdownMenuItem key={t} disabled={!puedeAgregar(t)} onSelect={() => agregar(t)}>
                  <Icon />
                  {NOMBRE_BOTON[t]}
                  <span className="ml-auto text-[11.5px] text-muted-foreground">{limite}</span>
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>
        {botones.some((b) => b.tipo === "respuesta") && botones.some((b) => b.tipo !== "respuesta") && (
          <p className="text-[12px] text-muted-foreground">Meta pide agrupar las respuestas rápidas aparte; las ordenamos solas al guardar.</p>
        )}
      </Seccion>

      {cuerpo && (
        <Seccion titulo="Vista previa">
          <VistaPrevia cuerpo={cuerpo} ejemplos={ejemplos} encabezado={conMedio ? plantilla!.encabezado : encabezado} pie={pie} botones={botones} />
        </Seccion>
      )}

      <div className="sticky bottom-0 -mx-6 flex flex-wrap items-center gap-3 border-t border-[#efecf9] bg-white px-6 py-4">
        <p className="flex min-w-0 flex-1 items-center gap-1.5 text-[12.5px] text-muted-foreground">
          <Clock3 className="size-3.5 flex-none" />
          {faltanEjemplos && vars.length ? "Completa un ejemplo para cada variable." : !botonesOk ? "Revisa los botones marcados en rojo." : nueva ? "Meta la revisa antes de usarla." : "Meta la revisa de nuevo · 1 cambio cada 24 h"}
        </p>
        <Button type="submit" disabled={!puede} className="h-10 rounded-xl px-5">
          {enviando ? <Loader2 className="animate-spin" /> : <Send />}
          {nueva ? "Enviar a revisión" : "Guardar y enviar"}
        </Button>
      </div>
      {!nueva && plantilla && <UsoAviso />}
    </form>
  );
}

function UsoAviso() {
  return (
    <p className="flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
      <Users className="size-3.5" />
      Siguen con la versión aprobada mientras Meta revisa los cambios.
    </p>
  );
}
