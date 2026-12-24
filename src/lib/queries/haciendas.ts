import "server-only";
import { and, asc, between, eq, inArray, sql } from "drizzle-orm";
import { db, t } from "@/db";
import { addDays } from "@/lib/dates";

/** Nómina de una semana: suma de asistencias × tarifa + ajustes guardados. */
export async function payrollForWeek(haciendaId: number, weekStart: string) {
  const weekEnd = addDays(weekStart, 6);
  const [workers, rows, pagos, labores] = await Promise.all([
    db.select().from(t.trabajadores).where(eq(t.trabajadores.haciendaId, haciendaId)).orderBy(asc(t.trabajadores.name)),
    db.select().from(t.asistencias).where(and(eq(t.asistencias.haciendaId, haciendaId), between(t.asistencias.date, weekStart, weekEnd))),
    db.select().from(t.pagosNomina).where(and(eq(t.pagosNomina.haciendaId, haciendaId), eq(t.pagosNomina.weekStart, weekStart))),
    db.select().from(t.labores),
  ]);
  const laborMap = new Map(labores.map((l) => [l.id, l]));
  const pagoMap = new Map(pagos.map((p) => [p.trabajadorId, p]));
  const lines = workers
    .map((w) => {
      const mine = rows.filter((r) => r.trabajadorId === w.id);
      const base = Math.round(mine.reduce((a, r) => a + r.quantity * r.rate, 0) * 100) / 100;
      const days = mine.filter((r) => r.payType === "dia").reduce((a, r) => a + r.quantity, 0);
      const hours = mine.filter((r) => r.payType === "hora").reduce((a, r) => a + r.quantity, 0);
      const laborIds = [...new Set(mine.map((r) => r.laborId))];
      const pago = pagoMap.get(w.id);
      const extra = pago?.extra ?? 0;
      const discount = pago?.discount ?? 0;
      return {
        trabajador: w,
        labores: laborIds.map((id) => laborMap.get(id)).filter(Boolean) as (typeof labores)[number][],
        daysWorked: mine.length,
        days, hours, base, extra, discount,
        total: Math.round((base + extra - discount) * 100) / 100,
        pago,
      };
    })
    .filter((l) => l.daysWorked > 0 || l.pago);
  return { lines, total: lines.reduce((a, l) => a + l.total, 0), paid: lines.filter((l) => l.pago?.paid).reduce((a, l) => a + l.total, 0) };
}

/** Total de nómina por semana (para gráficos), a partir de asistencias. */
export async function payrollByWeek(haciendaIds: number[] | null, from: string, to: string) {
  const where = and(between(t.asistencias.date, from, to), haciendaIds ? inArray(t.asistencias.haciendaId, haciendaIds) : undefined);
  const rows = await db
    .select({
      week: sql<string>`DATE_SUB(${t.asistencias.date}, INTERVAL WEEKDAY(${t.asistencias.date}) DAY)`.as("week"),
      total: sql<number>`SUM(${t.asistencias.quantity} * ${t.asistencias.rate})`.mapWith(Number),
      people: sql<number>`COUNT(DISTINCT ${t.asistencias.trabajadorId})`.mapWith(Number),
    })
    .from(t.asistencias)
    .where(where)
    .groupBy(sql`week`)
    .orderBy(sql`week`);
  return rows.map((r) => ({ ...r, week: String(r.week).slice(0, 10) }));
}

export type PlantType = "entrada" | "salida" | "descarte" | "enferma" | "mutacion";
export const PLANT_TYPES: { key: PlantType; label: string; sign: number; tone: "green" | "blue" | "gray" | "yellow" | "red" }[] = [
  { key: "entrada", label: "Entrada", sign: 1, tone: "green" },
  { key: "salida", label: "Salida / venta", sign: -1, tone: "blue" },
  { key: "descarte", label: "Descarte (muerta / botada)", sign: -1, tone: "gray" },
  { key: "enferma", label: "Planta enferma", sign: 0, tone: "yellow" },
  { key: "mutacion", label: "Mutación", sign: 0, tone: "red" },
];
export const plantLabel = (k: string) => PLANT_TYPES.find((p) => p.key === k)?.label ?? k;

/** Inventario de plantas resumido. haciendaId null = todas. */
export async function plantSummary(haciendaId: number | null, from: string, to: string) {
  const hw = haciendaId ? eq(t.plantMovimientos.haciendaId, haciendaId) : undefined;
  const [totals, period, byVariety, monthly, problems, list] = await Promise.all([
    db.select({ type: t.plantMovimientos.type, qty: sql<number>`SUM(${t.plantMovimientos.quantity})`.mapWith(Number) })
      .from(t.plantMovimientos).where(hw).groupBy(t.plantMovimientos.type),
    db.select({ type: t.plantMovimientos.type, qty: sql<number>`SUM(${t.plantMovimientos.quantity})`.mapWith(Number) })
      .from(t.plantMovimientos).where(and(hw, between(t.plantMovimientos.date, from, to))).groupBy(t.plantMovimientos.type),
    db.select({ variety: t.plantMovimientos.variety, type: t.plantMovimientos.type, qty: sql<number>`SUM(${t.plantMovimientos.quantity})`.mapWith(Number) })
      .from(t.plantMovimientos).where(hw).groupBy(t.plantMovimientos.variety, t.plantMovimientos.type),
    db.select({
      month: sql<string>`DATE_FORMAT(${t.plantMovimientos.date}, '%Y-%m')`.as("month"),
      type: t.plantMovimientos.type,
      qty: sql<number>`SUM(${t.plantMovimientos.quantity})`.mapWith(Number),
    }).from(t.plantMovimientos).where(and(hw, between(t.plantMovimientos.date, from, to))).groupBy(sql`month`, t.plantMovimientos.type),
    db.select().from(t.plantMovimientos)
      .where(and(hw, between(t.plantMovimientos.date, from, to), inArray(t.plantMovimientos.type, ["enferma", "mutacion"])))
      .orderBy(sql`${t.plantMovimientos.date} DESC`),
    db.select().from(t.plantMovimientos).where(and(hw, between(t.plantMovimientos.date, from, to)))
      .orderBy(sql`${t.plantMovimientos.date} DESC, ${t.plantMovimientos.id} DESC`),
  ]);
  const sum = (rows: { type: string; qty: number }[], k: string) => rows.filter((r) => r.type === k).reduce((a, r) => a + r.qty, 0);
  const stock = sum(totals, "entrada") - sum(totals, "salida") - sum(totals, "descarte");
  const varieties = new Map<string, { variety: string; entrada: number; salida: number; descarte: number; enferma: number; mutacion: number; stock: number }>();
  for (const r of byVariety) {
    const v = varieties.get(r.variety) ?? { variety: r.variety, entrada: 0, salida: 0, descarte: 0, enferma: 0, mutacion: 0, stock: 0 };
    v[r.type as PlantType] += r.qty;
    v.stock = v.entrada - v.salida - v.descarte;
    varieties.set(r.variety, v);
  }
  return {
    stock,
    period: Object.fromEntries(PLANT_TYPES.map((p) => [p.key, sum(period, p.key)])) as Record<PlantType, number>,
    varieties: [...varieties.values()].sort((a, b) => b.stock - a.stock),
    monthly,
    problems,
    list,
  };
}
