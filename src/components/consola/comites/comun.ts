import { Clock, MoonStar, Sparkles, Zap } from "lucide-react";
import type { ComiteDetalle, GrupoEquipo } from "@/lib/comites-consola";
import { diasDesde } from "@/components/consola/comites/tiempo";

export type Estado = "activo" | "poco" | "dormido" | "nunca";

export const ESTADOS: Record<Estado, { l: string; hint: string; dot: string; icon: typeof Zap; box: string; txt: string }> = {
  activo: { l: "Activos", hint: "Entraron esta semana", dot: "bg-[#1faa63]", icon: Zap, box: "bg-[#e3f9ee] text-[#0b7a46]", txt: "text-[#0b7a46]" },
  poco: { l: "Poco activos", hint: "8 a 20 días sin entrar", dot: "bg-[#e0a100]", icon: Clock, box: "bg-[#fff1d6] text-[#8a5a00]", txt: "text-[#8a5a00]" },
  dormido: { l: "Dormidos", hint: "Más de 20 días sin entrar", dot: "bg-[#c8102e]", icon: MoonStar, box: "bg-[#fdecef] text-[#c8102e]", txt: "text-[#b3122e]" },
  nunca: { l: "Nunca entraron", hint: "Sin primer ingreso", dot: "bg-[#9b93c9]", icon: Sparkles, box: "bg-lav text-primary", txt: "text-muted-foreground" },
};

/** Según el último ingreso de cualquier persona del equipo del comité. */
export function estadoDe(c: Pick<ComiteDetalle, "ingreso">, ahora: number): Estado {
  const dias = diasDesde(c.ingreso, ahora);
  if (dias === null) return "nunca";
  if (dias <= 7) return "activo";
  if (dias <= 20) return "poco";
  return "dormido";
}

/** Mientras mayor el número, más urgente es revisar el comité. */
export function riesgo(c: Pick<ComiteDetalle, "ingreso">, ahora: number) {
  const base = { dormido: 300, nunca: 250, poco: 150, activo: 0 }[estadoDe(c, ahora)];
  return base + (diasDesde(c.ingreso, ahora) ?? 60);
}

export type Orden = "riesgo" | "visita" | "nombre";
export const ORDEN_L: Record<Orden, string> = { riesgo: "Necesitan atención", visita: "Última visita", nombre: "Nombre" };

export const nombrePlan = (c: Pick<ComiteDetalle, "plan" | "enPrueba">) => (c.enPrueba ? "Prueba" : c.plan === "BASICO" ? "Pequeño" : c.plan === "ESTANDAR" ? "Estándar" : "Grande");

/** Las iniciales de lo que distingue al comité: «Comité de Agua Potable Quema» es Q. */
export function iniciales(nombre: string) {
  const palabras = nombre.split(/\s+/).filter((p) => !/^(comit[eé]|apr|ssr|de|del|la|agua|potable|rural)$/i.test(p));
  return (palabras.length ? palabras : nombre.split(/\s+/))
    .slice(0, 2)
    .map((p) => p[0] ?? "")
    .join("")
    .toUpperCase();
}

export const inicialesPersona = (n: string) =>
  n
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0] ?? "")
    .join("")
    .toUpperCase();

export const GRUPOS_EQUIPO: { k: GrupoEquipo; l: string }[] = [
  { k: "administracion", l: "Administración" },
  { k: "tesorero", l: "Tesorero" },
  { k: "secretario", l: "Secretario" },
  { k: "revisor", l: "Revisores" },
  { k: "operador", l: "Operadores" },
];

export const TONO_GRUPO: Record<GrupoEquipo, string> = {
  administracion: "bg-deep text-white",
  tesorero: "bg-lav text-primary",
  secretario: "bg-lav text-primary",
  revisor: "bg-[#eef4ff] text-[#1d4b85]",
  operador: "bg-[#fff1d6] text-[#8a5a00]",
};

/** Un enlace de WhatsApp al teléfono del responsable, o null si no se puede armar. */
export function enlaceWhatsapp(telefono: string | null) {
  const digitos = (telefono ?? "").replace(/\D/g, "");
  const completo = digitos.length === 9 ? `56${digitos}` : digitos.length === 11 && digitos.startsWith("56") ? digitos : null;
  return completo ? `https://wa.me/${completo}` : null;
}
