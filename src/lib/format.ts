const money = new Intl.NumberFormat("es-EC", { style: "currency", currency: "USD", minimumFractionDigits: 2 });
const num = new Intl.NumberFormat("es-EC", { maximumFractionDigits: 2 });

export const fmtMoney = (n: number | null | undefined) => money.format(Number(n ?? 0));
export const fmtNum = (n: number | null | undefined) => num.format(Number(n ?? 0));

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const DIAS_CORTOS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

export { MESES, MESES_CORTOS, DIAS, DIAS_CORTOS };

/** "2026-12-23" -> "23 dic 2026" */
export function fmtDate(iso: string | null | undefined, opts: { year?: boolean } = {}) {
  if (!iso) return "—";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${d} ${MESES_CORTOS[m - 1]}${opts.year === false ? "" : ` ${y}`}`;
}

/** "2026-12-23" -> "miércoles 23 de diciembre" */
export function fmtDateLong(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${DIAS[dow]} ${d} de ${MESES[m - 1]}`;
}

export function fmtMonth(ym: string) {
  const [y, m] = ym.split("-").map(Number);
  return `${MESES_CORTOS[m - 1]} ${String(y).slice(2)}`;
}

export const payTypeLabel = (p: string) => (p === "hora" ? "por hora" : "por día");
export const unitLabel: Record<string, string> = { hora: "hora", dia: "día", viaje: "viaje", m3: "m³", unidad: "unidad" };
