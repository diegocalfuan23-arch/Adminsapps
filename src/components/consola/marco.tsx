"use client";

import { useEffect, useState } from "react";
import { Logo } from "@/components/marca/logo";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, Bot, Building2, Droplet, Gauge, Inbox, Layers, LayoutGrid, Link2, LogOut, Menu, MessageSquareText, Settings, Wrench, X, type LucideIcon } from "lucide-react";
import { signOut } from "@/lib/auth-client";
import type { Avisos } from "@/lib/consola";
import { cn } from "@/lib/utils";

type Item = { href: string; texto: string; icono: LucideIcon; exacto?: boolean; aviso?: keyof Avisos };

/** El menú dentro de Facilapr. */
const FACILAPR: Item[] = [
  { href: "/facilapr", texto: "Resumen", icono: LayoutGrid, exacto: true },
  { href: "/facilapr/comites", texto: "Comités", icono: Building2, aviso: "comites" },
  { href: "/facilapr/planes", texto: "Planes", icono: Layers },
  { href: "/facilapr/plantillas", texto: "Plantillas", icono: MessageSquareText },
  { href: "/facilapr/asistente", texto: "Asistente", icono: Bot, aviso: "asistente" },
  { href: "/facilapr/lecturas", texto: "Lecturas", icono: Gauge, aviso: "lecturas" },
  { href: "/facilapr/direcciones", texto: "Enlaces", icono: Link2 },
  { href: "/consultas", texto: "Consultas", icono: Inbox, aviso: "consultas" },
];

/** El menú del panel completo: una entrada por producto. */
const PANEL: Item[] = [
  { href: "/", texto: "Resumen", icono: LayoutGrid, exacto: true },
  { href: "/facilapr", texto: "Facilapr", icono: Droplet },
  { href: "/mecanicoapp", texto: "mecanicoapp", icono: Wrench },
];

/** Las páginas que pertenecen a Facilapr (Consultas es de facilapr.cl). */
const enFacilapr = (ruta: string) => ["/facilapr", "/facilagua", "/consultas"].some((p) => ruta.startsWith(p));
const estaEn = (ruta: string, i: Item) => (i.exacto ? ruta === i.href : ruta.startsWith(i.href));

const SECUNDARIO = "flex h-10 items-center gap-3 rounded-xl px-3 text-[14px] font-medium text-[#4a4569] no-underline transition-colors hover:bg-[#faf9ff] hover:text-deep";

type Datos = { avisos: Avisos; usuario: string };

function Lateral({ ruta, avisos, usuario, onElegir, onIr }: Datos & { ruta: string; onElegir: (href: string) => void; onIr?: () => void }) {
  const router = useRouter();
  const dentro = enFacilapr(ruta);

  async function salir() {
    await signOut();
    router.push("/entrar");
    router.refresh();
  }

  return (
    <div className="flex h-full flex-col border-r border-[#ebe8f7] bg-white p-4">
      <div className="mb-7 flex items-center gap-3 px-2 pt-2">
        {dentro ? (
          <Logo />
        ) : (
          <span className="grid size-[38px] place-items-center rounded-xl bg-primary text-white">
            <LayoutGrid className="size-5" aria-hidden />
          </span>
        )}
        <div className="leading-tight">
          <p className="text-[15px] font-bold text-deep">{dentro ? "FacilAPR" : "Panel"}</p>
          <p className="text-[12px] text-muted-foreground">{dentro ? "Administración" : "Mis productos"}</p>
        </div>
      </div>

      <nav aria-label="Secciones" className="flex-1 overflow-y-auto">
        <ul className="space-y-0.5">
          {(dentro ? FACILAPR : PANEL).map((i) => {
            const activo = estaEn(ruta, i);
            const n = i.aviso ? avisos[i.aviso] : 0;
            return (
              <li key={i.href}>
                <Link
                  href={i.href}
                  onClick={(e) => {
                    // Abrir en otra pestaña no cambia de sección.
                    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                    onElegir(i.href);
                    onIr?.();
                  }}
                  aria-current={activo ? "page" : undefined}
                  className={cn("relative flex h-10 items-center gap-3 rounded-xl px-3 text-[14px] no-underline transition-colors", activo ? "bg-[#f3f0ff] font-semibold text-primary" : "font-medium text-[#4a4569] hover:bg-[#faf9ff] hover:text-deep")}
                >
                  {activo && <span aria-hidden className="absolute inset-y-2 -left-4 w-[3px] rounded-r-full bg-primary" />}
                  <i.icono className={cn("size-[18px]", !activo && "text-[#8a85a8]")} aria-hidden />
                  {i.texto}
                  {n > 0 && <span className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-white tabular-nums">{n}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="mt-auto space-y-0.5 border-t border-[#ebe8f7] pt-3">
        {dentro && (
          <Link href="/" onClick={onIr} className={SECUNDARIO}>
            <ArrowLeft className="size-[18px] text-[#8a85a8]" aria-hidden />
            Volver al panel
          </Link>
        )}
        <Link href="/configuracion" onClick={onIr} className={cn(SECUNDARIO, ruta.startsWith("/configuracion") && "bg-[#f3f0ff] text-primary")}>
          <Settings className="size-[18px] text-[#8a85a8]" aria-hidden />
          Ajustes
        </Link>
        <div className="mt-2 flex items-center gap-3 rounded-xl bg-[#f7f6fd] p-2.5">
          <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-[13px] font-bold text-white">
            {usuario.trim().charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-[14px] font-semibold text-deep">{usuario}</p>
            <p className="truncate text-[12px] text-muted-foreground">Super admin</p>
          </div>
          <button type="button" onClick={salir} aria-label="Cerrar sesión" className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-white hover:text-deep">
            <LogOut className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

/** El marco del panel: menú claro fijo a la izquierda; en el teléfono, barra arriba y cajón. */
export function Marco({ children, ...datos }: Datos & { children: React.ReactNode }) {
  const ruta = usePathname();
  const [abierto, setAbierto] = useState(false);
  // El menú marca la sección apenas se toca, sin esperar a que llegue la página.
  const [elegido, setElegido] = useState<{ desde: string; a: string } | null>(null);
  if (elegido && elegido.desde !== ruta) setElegido(null);
  const marcada = elegido?.desde === ruta ? elegido.a : ruta;
  const elegir = (a: string) => setElegido({ desde: ruta, a });
  const dentro = enFacilapr(ruta);

  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAbierto(false);
    };
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, []);

  return (
    <div className="relative isolate min-h-dvh bg-[#f7f6fd] text-sm">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] lg:block">
        <Lateral ruta={marcada} {...datos} onElegir={elegir} />
      </aside>

      <header className="flex h-16 items-center gap-3 px-4 sm:px-8 lg:hidden">
        <button type="button" onClick={() => setAbierto(true)} aria-label="Abrir menú" className="grid size-9 place-items-center rounded-lg hover:bg-white">
          <Menu className="size-5" />
        </button>
        <p className="text-[13px] text-muted-foreground">{dentro ? "FacilAPR · Administración" : "Panel · Mis productos"}</p>
      </header>

      {abierto && (
        <div role="dialog" aria-modal="true" aria-label="Menú" className="fixed inset-0 z-40 lg:hidden">
          <button type="button" aria-label="Cerrar menú" onClick={() => setAbierto(false)} className="absolute inset-0 bg-[#1d0f86]/30 backdrop-blur-[2px]" />
          <div className="absolute inset-y-0 left-0 w-[284px] shadow-2xl">
            <Lateral ruta={marcada} {...datos} onElegir={elegir} onIr={() => setAbierto(false)} />
            <button type="button" onClick={() => setAbierto(false)} aria-label="Cerrar" className="absolute top-6 right-3 grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-[#f3f0ff]">
              <X className="size-4" />
            </button>
          </div>
        </div>
      )}

      <main className="lg:pl-[248px]">
        {/* El asistente ocupa la pantalla: más ancho y sin el espacio de abajo. */}
        <div className={cn("mx-auto px-4 pb-16 sm:px-8 lg:pt-8", ruta === "/facilapr/asistente" ? "max-w-[1680px] xl:pb-4" : "max-w-[1500px]")}>{children}</div>
      </main>
    </div>
  );
}
