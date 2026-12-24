import "server-only";
import { and, between, eq, sql } from "drizzle-orm";
import { db, t } from "@/db";

export async function monthlyTotals(from: string, to: string) {
  const rows = await db.select({
    month: sql<string>`DATE_FORMAT(${t.movimientos.date}, '%Y-%m')`.as("month"),
    type: t.movimientos.type,
    total: sql<number>`SUM(${t.movimientos.amount})`.mapWith(Number),
  }).from(t.movimientos).where(between(t.movimientos.date, from, to)).groupBy(sql`month`, t.movimientos.type);
  return rows;
}

export async function byCategory(type: "ingreso" | "egreso", from: string, to: string) {
  return db.select({
    id: t.movimientos.categoriaId,
    name: sql<string>`COALESCE(${t.categorias.name}, 'Sin categoría')`,
    color: sql<string>`COALESCE(${t.categorias.color}, '#9aa59c')`,
    total: sql<number>`SUM(${t.movimientos.amount})`.mapWith(Number),
  }).from(t.movimientos).leftJoin(t.categorias, eq(t.categorias.id, t.movimientos.categoriaId))
    .where(and(eq(t.movimientos.type, type), between(t.movimientos.date, from, to)))
    .groupBy(t.movimientos.categoriaId, t.categorias.name, t.categorias.color)
    .orderBy(sql`4 DESC`);
}

export async function totals(from: string, to: string) {
  const [r] = await db.select({
    ingresos: sql<number>`COALESCE(SUM(CASE WHEN ${t.movimientos.type}='ingreso' THEN ${t.movimientos.amount} END),0)`.mapWith(Number),
    egresos: sql<number>`COALESCE(SUM(CASE WHEN ${t.movimientos.type}='egreso' THEN ${t.movimientos.amount} END),0)`.mapWith(Number),
  }).from(t.movimientos).where(between(t.movimientos.date, from, to));
  return r;
}

/** Agrupa categorías pequeñas en "Otras" para que el gráfico se entienda. */
export function topWithOther<T extends { name: string; color: string; total: number }>(rows: T[], max = 6) {
  if (rows.length <= max) return rows.map((r) => ({ name: r.name, color: r.color, value: Math.round(r.total * 100) / 100 }));
  const top = rows.slice(0, max - 1).map((r) => ({ name: r.name, color: r.color, value: Math.round(r.total * 100) / 100 }));
  const rest = rows.slice(max - 1).reduce((a, r) => a + r.total, 0);
  return [...top, { name: "Otras", color: "#9aa59c", value: Math.round(rest * 100) / 100 }];
}
