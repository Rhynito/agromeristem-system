import "server-only";
import { and, between, eq, isNotNull, ne } from "drizzle-orm";
import { db, t } from "@/db";
import { addDays, dow, weekPaidOn } from "@/lib/dates";

export type CalItem = { key: string; date: string; title: string; kind: string; time?: string | null; href?: string; done?: boolean; id?: number; description?: string | null };

export const EVENT_KINDS: Record<string, { label: string; color: string }> = {
  entrega: { label: "Entrega", color: "#2e7d32" },
  pago: { label: "Pago programado", color: "#e53935" },
  cobro: { label: "Cobro", color: "#1e88e5" },
  mantenimiento: { label: "Mantenimiento", color: "#f59e0b" },
  reunion: { label: "Reunión", color: "#8e24aa" },
  otro: { label: "Otro", color: "#546e7a" },
  orden: { label: "Orden de trabajo", color: "#00897b" },
};

/** Eventos manuales + fechas de entrega de órdenes de trabajo. */
export async function calendarItems(from: string, to: string): Promise<CalItem[]> {
  const [evs, ords, clientes, haciendas] = await Promise.all([
    db.select().from(t.eventos).where(between(t.eventos.date, from, to)),
    db.select().from(t.ordenesTrabajo).where(and(isNotNull(t.ordenesTrabajo.dueDate), between(t.ordenesTrabajo.dueDate, from, to), ne(t.ordenesTrabajo.status, "cobrada"))),
    db.select({ id: t.clientes.id, name: t.clientes.name }).from(t.clientes).where(eq(t.clientes.active, true)),
    db.select({ id: t.haciendas.id, name: t.haciendas.name, payDay: t.haciendas.payDay }).from(t.haciendas).where(and(eq(t.haciendas.active, true), isNotNull(t.haciendas.payDay))),
  ]);
  // Días de pago de nómina de cada hacienda (se repiten cada semana).
  const paydays: CalItem[] = [];
  for (let d = from; d <= to; d = addDays(d, 1))
    for (const h of haciendas)
      if (h.payDay === dow(d))
        paydays.push({ key: `p${h.id}-${d}`, date: d, title: `Pagar nómina · ${h.name}`, kind: "pago", href: `/haciendas/${h.id}/nomina?semana=${weekPaidOn(d)}` });
  const cli = new Map(clientes.map((c) => [c.id, c.name]));
  const all: CalItem[] = [
    ...evs.map((e) => ({ key: `e${e.id}`, id: e.id, date: e.date, title: e.title, kind: e.kind, time: e.time, done: e.done, description: e.description })),
    ...paydays,
    ...ords.map((o) => ({ key: `o${o.id}`, date: o.dueDate!, title: `Entregar orden #${o.id} – ${cli.get(o.clienteId) ?? ""}`, kind: "orden", href: `/maquinaria/ordenes?editar=${o.id}`, done: o.status === "terminada" })),
  ];
  return all.sort((a, b) => (a.date + (a.time ?? "")).localeCompare(b.date + (b.time ?? "")));
}
