/**
 * Fechas de la pantalla Comités, siempre en hora de Chile y respecto de un `ahora` que manda el servidor:
 * así el texto sale igual en el servidor y en el navegador, sin importar la zona donde corran.
 */

const ZONA = "America/Santiago";
const DIA = new Intl.DateTimeFormat("en-CA", { timeZone: ZONA });
const HORA = new Intl.DateTimeFormat("es-CL", { timeZone: ZONA, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"];
const MESES_LARGOS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];

/** «AAAA-MM-DD» del día de Chile de un instante. */
export const diaDe = (t: number) => DIA.format(t);

const partes = (dia: string) => ({ a: Number(dia.slice(0, 4)), m: Number(dia.slice(5, 7)) - 1, d: Number(dia.slice(8, 10)) });

export function diasDesde(t: number | null, ahora: number) {
  if (t === null) return null;
  return Math.round((Date.parse(diaDe(ahora)) - Date.parse(diaDe(t))) / 86_400_000);
}

/** «hace 12 min», «hoy 16:31», «ayer 10:12», «hace 4 días», «3 nov». */
export function cuando(t: number | null, ahora: number) {
  if (t === null) return "Nunca";
  const min = Math.round((ahora - t) / 60_000);
  if (min < 60) return `hace ${Math.max(1, min)} min`;
  const dias = diasDesde(t, ahora)!;
  if (dias === 0) return `hoy ${HORA.format(t)}`;
  if (dias === 1) return `ayer ${HORA.format(t)}`;
  if (dias < 45) return `hace ${dias} días`;
  return fechaCorta(t);
}

export function fechaCorta(t: number) {
  const { m, d } = partes(diaDe(t));
  return `${d} ${MESES[m]}`;
}

export function fechaCompleta(t: number) {
  const { a, m, d } = partes(diaDe(t));
  return `${d} ${MESES[m]} ${a}, ${HORA.format(t)}`;
}

export function mesAnio(t: number) {
  const { a, m } = partes(diaDe(t));
  return `${MESES_LARGOS[m]} ${a}`;
}

/** El nombre del mes anterior al de `ahora`. */
export function mesAnterior(ahora: number) {
  return MESES_LARGOS[(partes(diaDe(ahora)).m + 11) % 12];
}

/** Para los días del mapa de uso, que vienen como «AAAA-MM-DD». */
export function fechaCortaDia(dia: string) {
  const { m, d } = partes(dia);
  return `${d} ${MESES[m]}`;
}

export function fechaLargaDia(dia: string) {
  const { a, m, d } = partes(dia);
  return `${DIAS[new Date(Date.UTC(a, m, d)).getUTCDay()]} ${d} ${MESES[m]}`;
}

export const pesos = (n: number) => `$${n.toLocaleString("es-CL")}`;
