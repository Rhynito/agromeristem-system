import "server-only";
import { and, asc, between, eq, inArray, sql } from "drizzle-orm";
import { db, t } from "@/db";
import { addDays, today, weekStart } from "@/lib/dates";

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

export type PendingWeek = { haciendaId: number; week: string; total: number; paid: number; pending: number; people: number };

/**
 * Nómina por pagar de las últimas `weeks` semanas (incluida la actual), por hacienda y semana.
 * Cuenta lo trabajado en asistencia más los ajustes guardados, menos lo ya marcado como pagado.
 */
export async function pendingPayroll(weeks = 8): Promise<PendingWeek[]> {
  const ws = weekStart(today());
  const from = addDays(ws, -7 * (weeks - 1));
  const weekExpr = sql<string>`DATE_SUB(${t.asistencias.date}, INTERVAL WEEKDAY(${t.asistencias.date}) DAY)`;
  const [base, pagos, activeH] = await Promise.all([
    db.select({
      h: t.asistencias.haciendaId, w: weekExpr.as("w"), tid: t.asistencias.trabajadorId,
      base: sql<number>`SUM(${t.asistencias.quantity} * ${t.asistencias.rate})`.mapWith(Number),
    }).from(t.asistencias).where(between(t.asistencias.date, from, addDays(ws, 6)))
      .groupBy(t.asistencias.haciendaId, sql`w`, t.asistencias.trabajadorId),
    db.select().from(t.pagosNomina).where(between(t.pagosNomina.weekStart, from, ws)),
    db.select({ id: t.haciendas.id }).from(t.haciendas).where(eq(t.haciendas.active, true)),
  ]);
  const active = new Set(activeH.map((h) => h.id));
  const lines = new Map<string, { h: number; w: string; base: number; extra: number; discount: number; paid: boolean }>();
  for (const r of base) {
    const w = String(r.w).slice(0, 10);
    lines.set(`${r.h}|${w}|${r.tid}`, { h: r.h, w, base: r.base, extra: 0, discount: 0, paid: false });
  }
  for (const p of pagos) {
    const k = `${p.haciendaId}|${p.weekStart}|${p.trabajadorId}`;
    const l = lines.get(k) ?? { h: p.haciendaId, w: p.weekStart, base: 0, extra: 0, discount: 0, paid: false };
    lines.set(k, { ...l, extra: p.extra, discount: p.discount, paid: p.paid });
  }
  const out = new Map<string, PendingWeek>();
  for (const l of lines.values()) {
    if (!active.has(l.h)) continue;
    const total = Math.round((l.base + l.extra - l.discount) * 100) / 100;
    if (total === 0) continue;
    const k = `${l.h}|${l.w}`;
    const o = out.get(k) ?? { haciendaId: l.h, week: l.w, total: 0, paid: 0, pending: 0, people: 0 };
    o.total += total;
    if (l.paid) o.paid += total;
    else { o.pending += total; o.people += 1; }
    out.set(k, o);
  }
  return [...out.values()].map((o) => ({ ...o, total: Math.round(o.total * 100) / 100, paid: Math.round(o.paid * 100) / 100, pending: Math.round(o.pending * 100) / 100 }))
    .sort((a, b) => a.week.localeCompare(b.week) || a.haciendaId - b.haciendaId);
}

export type PlantLot = { variety: string; lot: string | null; stock: number; enferma: number; mutacion: number };

/** Plantas que hay hoy en la hacienda, por variedad y lote (solo las que tienen existencias). */
export async function plantLots(haciendaId: number, excludeId?: number): Promise<PlantLot[]> {
  const rows = await db.select({
    variety: t.plantMovimientos.variety, lot: t.plantMovimientos.lot, type: t.plantMovimientos.type,
    qty: sql<number>`SUM(${t.plantMovimientos.quantity})`.mapWith(Number),
  }).from(t.plantMovimientos)
    .where(and(eq(t.plantMovimientos.haciendaId, haciendaId), excludeId ? sql`${t.plantMovimientos.id} <> ${excludeId}` : undefined))
    .groupBy(t.plantMovimientos.variety, t.plantMovimientos.lot, t.plantMovimientos.type);
  const map = new Map<string, PlantLot>();
  for (const r of rows) {
    const lot = r.lot?.trim() || null;
    const k = `${r.variety.trim().toLowerCase()}|${(lot ?? "").toLowerCase()}`;
    const v = map.get(k) ?? { variety: r.variety.trim(), lot, stock: 0, enferma: 0, mutacion: 0 };
    if (r.type === "entrada") v.stock += r.qty;
    else if (r.type === "salida" || r.type === "descarte") v.stock -= r.qty;
    else if (r.type === "enferma") v.enferma += r.qty;
    else if (r.type === "mutacion") v.mutacion += r.qty;
    map.set(k, v);
  }
  return [...map.values()].filter((v) => v.stock > 0)
    .sort((a, b) => a.variety.localeCompare(b.variety, "es") || (a.lot ?? "").localeCompare(b.lot ?? "", "es", { numeric: true }));
}
