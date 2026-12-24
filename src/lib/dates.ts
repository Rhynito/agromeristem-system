// Fechas como texto "YYYY-MM-DD" para evitar líos de zona horaria.
const TZ = "America/Guayaquil";

export function today(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

function toUTC(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}
const toISO = (d: Date) => d.toISOString().slice(0, 10);

export function addDays(iso: string, n: number) {
  const d = toUTC(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return toISO(d);
}

/** Lunes de la semana de la fecha. */
export function weekStart(iso: string) {
  const d = toUTC(iso);
  const dow = (d.getUTCDay() + 6) % 7; // 0 = lunes
  d.setUTCDate(d.getUTCDate() - dow);
  return toISO(d);
}

export function weekDays(start: string) {
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function monthStart(iso: string) {
  return iso.slice(0, 7) + "-01";
}
export function monthEnd(iso: string) {
  const d = toUTC(monthStart(iso));
  d.setUTCMonth(d.getUTCMonth() + 1);
  d.setUTCDate(0);
  return toISO(d);
}
export function addMonths(iso: string, n: number) {
  const d = toUTC(monthStart(iso));
  d.setUTCMonth(d.getUTCMonth() + n);
  return toISO(d);
}
/** Lista de "YYYY-MM" de los últimos n meses (incluye el actual). */
export function lastMonths(n: number, from = today()) {
  return Array.from({ length: n }, (_, i) => addMonths(from, i - (n - 1)).slice(0, 7));
}
export function isValidDate(s: unknown): s is string {
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
}
export function dow(iso: string) {
  return toUTC(iso).getUTCDay();
}

export const DIAS_SEMANA = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

/**
 * Semana de nómina (lunes) que se paga en una fecha de pago.
 * Si se paga lunes, martes o miércoles, se paga la semana anterior; si no, la misma semana.
 */
export function weekPaidOn(payDate: string) {
  const d = dow(payDate);
  return d >= 1 && d <= 3 ? addDays(weekStart(payDate), -7) : weekStart(payDate);
}

/** Próximo día de pago (hoy incluido) y el anterior (antes de hoy). */
export function paydays(payDay: number, now = today()) {
  const ahead = (payDay - dow(now) + 7) % 7;
  const next = addDays(now, ahead);
  return { next, prev: addDays(next, -7) };
}
