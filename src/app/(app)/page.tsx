import Link from "next/link";
import { and, between, eq, sql } from "drizzle-orm";
import { Users, Wallet, Sprout, Tractor, Scale, BellRing, CalendarDays, AlertTriangle, HandCoins, Bug, ArrowRight, CalendarClock } from "lucide-react";
import { db, t } from "@/db";
import { requireUser } from "@/lib/auth";
import { listHaciendas, listMaquinas } from "@/lib/queries/common";
import { monthlyTotals, totals } from "@/lib/queries/finanzas";
import { payrollByWeek, pendingPayroll } from "@/lib/queries/haciendas";
import { calendarItems, EVENT_KINDS } from "@/lib/queries/calendar";
import { addDays, DIAS_SEMANA, lastMonths, monthStart, paydays, today, weekPaidOn, weekStart } from "@/lib/dates";
import { fmtDate, fmtDateLong, fmtMoney, fmtMonth, fmtNum } from "@/lib/format";
import { Card, Stat } from "@/components/ui";
import { BarsChart } from "@/components/charts";

export default async function Dashboard() {
  const user = await requireUser();
  const now = today();
  const ws = weekStart(now), we = addDays(ws, 6);
  const ms = monthStart(now);
  const months = lastMonths(6, now);

  const [haciendas, maquinas, [workers], payWeeks, pending, stock, [machineWeek], monthTot, monthly, [porCobrar], [sick], upcoming] = await Promise.all([
    listHaciendas(), listMaquinas(),
    db.select({ n: sql<number>`COUNT(*)`.mapWith(Number) }).from(t.trabajadores).where(eq(t.trabajadores.active, true)),
    payrollByWeek(null, addDays(ws, -7 * 7), we),
    pendingPayroll(8),
    db.select({
      h: t.plantMovimientos.haciendaId,
      n: sql<number>`SUM(CASE ${t.plantMovimientos.type} WHEN 'entrada' THEN ${t.plantMovimientos.quantity} WHEN 'salida' THEN -${t.plantMovimientos.quantity} WHEN 'descarte' THEN -${t.plantMovimientos.quantity} ELSE 0 END)`.mapWith(Number),
    }).from(t.plantMovimientos).groupBy(t.plantMovimientos.haciendaId),
    db.select({ h: sql<number>`COALESCE(SUM(${t.maquinaRegistros.hours}),0)`.mapWith(Number), g: sql<number>`COALESCE(SUM(${t.maquinaRegistros.fuel}+${t.maquinaRegistros.food}+${t.maquinaRegistros.extra}),0)`.mapWith(Number) }).from(t.maquinaRegistros).where(between(t.maquinaRegistros.date, ws, we)),
    totals(ms, now),
    monthlyTotals(months[0] + "-01", now),
    db.select({ n: sql<number>`COUNT(*)`.mapWith(Number), s: sql<number>`COALESCE(SUM(${t.ordenesTrabajo.total}),0)`.mapWith(Number) }).from(t.ordenesTrabajo).where(eq(t.ordenesTrabajo.status, "terminada")),
    db.select({ n: sql<number>`COALESCE(SUM(${t.plantMovimientos.quantity}),0)`.mapWith(Number) }).from(t.plantMovimientos).where(and(between(t.plantMovimientos.date, addDays(now, -7), now), sql`${t.plantMovimientos.type} IN ('enferma','mutacion')`)),
    calendarItems(now, addDays(now, 7)),
  ]);

  // Nómina pagada vs. registrada de esta semana
  // Nómina de esta semana: total (con extras y descuentos), pagado y por pagar salen del mismo cálculo.
  const thisWeek = pending.filter((p) => p.week === ws);
  const weekTotal = thisWeek.reduce((a, p) => a + p.total, 0);
  const weekPaid = thisWeek.reduce((a, p) => a + p.paid, 0);
  const weekPending = thisWeek.reduce((a, p) => a + p.pending, 0);
  const totalStock = stock.reduce((a, s) => a + s.n, 0);
  const result = monthTot.ingresos - monthTot.egresos;
  const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Guayaquil", hour: "numeric", hour12: false }).format(new Date()));
  const greet = hour < 12 ? "Buenos días" : hour < 19 ? "Buenas tardes" : "Buenas noches";

  const finance = months.map((m) => ({
    mes: fmtMonth(m),
    ingresos: Math.round(monthly.filter((x) => x.month === m && x.type === "ingreso").reduce((a, x) => a + x.total, 0)),
    egresos: Math.round(monthly.filter((x) => x.month === m && x.type === "egreso").reduce((a, x) => a + x.total, 0)),
  }));
  const payroll = Array.from({ length: 8 }, (_, i) => {
    const w = addDays(ws, -7 * (7 - i));
    return { semana: fmtDate(w, { year: false }), total: Math.round(payWeeks.find((x) => x.week === w)?.total ?? 0) };
  });
  const plantsByH = haciendas.map((h) => ({ hacienda: h.name, plantas: stock.find((s) => s.h === h.id)?.n ?? 0 }));

  const alerts: { icon: typeof Bug; text: string; href: string; tone: string }[] = [];
  // Días de pago de nómina por hacienda
  const pendingOf = (h: number, w: string) => pending.find((p) => p.haciendaId === h && p.week === w)?.pending ?? 0;
  const covered = new Set<string>();
  for (const h of haciendas) {
    if (h.payDay == null) continue;
    const { next, prev } = paydays(h.payDay, now);
    const wPrev = weekPaidOn(prev), wNext = weekPaidOn(next);
    const late = pendingOf(h.id, wPrev);
    if (late > 0 && wPrev !== wNext) {
      covered.add(`${h.id}|${wPrev}`);
      alerts.push({ icon: AlertTriangle, text: `Nómina atrasada de ${h.name} (semana del ${fmtDate(wPrev, { year: false })}): faltan ${fmtMoney(late)}`, href: `/haciendas/${h.id}/nomina?semana=${wPrev}`, tone: "text-danger" });
    }
    const due = pendingOf(h.id, wNext);
    const inDays = Math.round((Date.parse(next) - Date.parse(now)) / 864e5);
    if (due > 0 && inDays <= 2) {
      covered.add(`${h.id}|${wNext}`);
      const when = inDays === 0 ? "Hoy" : inDays === 1 ? "Mañana" : `El ${DIAS_SEMANA[h.payDay].toLowerCase()}`;
      alerts.push({ icon: CalendarClock, text: `${when} toca pagar la nómina de ${h.name}: ${fmtMoney(due)} por pagar`, href: `/haciendas/${h.id}/nomina?semana=${wNext}`, tone: "text-warning" });
    }
  }
  const olderPending = pending.filter((p) => p.week < ws && p.pending > 0 && !covered.has(`${p.haciendaId}|${p.week}`)).reduce((a, p) => a + p.pending, 0);
  if (olderPending > 0) alerts.push({ icon: Wallet, text: `Nómina sin pagar de semanas anteriores: ${fmtMoney(olderPending)}`, href: "/finanzas#nomina", tone: "text-warning" });
  if (porCobrar?.n) alerts.push({ icon: HandCoins, text: `${porCobrar.n} orden(es) terminada(s) por cobrar: ${fmtMoney(porCobrar.s)}`, href: "/maquinaria/ordenes?estado=terminada", tone: "text-info" });
  if (sick?.n) alerts.push({ icon: Bug, text: `${fmtNum(sick.n)} plantas enfermas o con mutación registradas esta semana`, href: "/haciendas", tone: "text-danger" });
  const payDue = upcoming.filter((u) => u.kind === "pago" && !u.done && !u.key.startsWith("p"));
  if (payDue.length) alerts.push({ icon: AlertTriangle, text: `${payDue.length} pago(s) programado(s) en los próximos 7 días`, href: "/calendario", tone: "text-danger" });

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-ink sm:text-3xl">{greet}, {user.name.split(" ")[0]} 👋</h1>
        <p className="mt-1 text-base text-muted first-letter:uppercase">{fmtDateLong(now)}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        <Stat label="Personal activo" value={workers.n} hint={`${haciendas.length} hacienda(s)`} icon={Users} href="/haciendas" />
        <Stat label="Nómina esta semana" value={fmtMoney(weekTotal)} hint={`Pagado ${fmtMoney(weekPaid)} · por pagar ${fmtMoney(weekPending)}`} icon={Wallet} tone="yellow" href="/haciendas" />
        <Stat label="Plantas en inventario" value={fmtNum(totalStock)} icon={Sprout} href="/haciendas" />
        <Stat label="Horas de máquina (semana)" value={fmtNum(machineWeek.h)} hint={`Gastos ${fmtMoney(machineWeek.g)}`} icon={Tractor} tone="orange" href="/maquinaria" />
        <Stat label="Resultado del mes" value={fmtMoney(result)} hint={`Entró ${fmtMoney(monthTot.ingresos)} · salió ${fmtMoney(monthTot.egresos)}`} icon={Scale} tone={result >= 0 ? "green" : "red"} href="/finanzas" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card title="Para revisar" subtitle="Cosas pendientes que conviene atender" icon={BellRing} className="xl:col-span-2">
          {alerts.length === 0 ? <p className="rounded-xl bg-primary-soft px-4 py-3 text-base font-medium text-primary">✅ Todo al día. No hay pendientes importantes.</p> : (
            <ul className="space-y-2">{alerts.map((a, i) => (
              <li key={i}><Link href={a.href} className="flex items-center gap-3 rounded-xl border border-line px-4 py-3 text-base hover:bg-surface-2">
                <a.icon className={`h-6 w-6 shrink-0 ${a.tone}`} /><span className="flex-1">{a.text}</span><ArrowRight className="h-5 w-5 text-muted" />
              </Link></li>
            ))}</ul>
          )}
        </Card>
        <Card title="Próximos 7 días" icon={CalendarDays} action={<Link href="/calendario" className="btn btn-ghost btn-sm">Calendario →</Link>}>
          {upcoming.length === 0 ? <p className="text-muted">Nada programado esta semana.</p> : (
            <ul className="space-y-2">{upcoming.slice(0, 7).map((u) => (
              <li key={u.key} className="flex items-center gap-3">
                <span className="w-14 shrink-0 rounded-lg bg-surface-2 py-1 text-center text-sm font-bold">{fmtDate(u.date, { year: false })}</span>
                <span className="dot" style={{ background: EVENT_KINDS[u.kind]?.color }} />
                <span className={`truncate ${u.done ? "line-through opacity-60" : ""}`}>{u.title}</span>
              </li>
            ))}</ul>
          )}
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card title="Ingresos y gastos" subtitle="Últimos 6 meses" action={<Link href="/finanzas" className="btn btn-ghost btn-sm">Finanzas →</Link>}>
          <BarsChart data={finance} xKey="mes" money series={[{ key: "ingresos", label: "Ingresos", color: "var(--chart-in)" }, { key: "egresos", label: "Gastos", color: "var(--chart-out)" }]} />
        </Card>
        <Card title="Nómina por semana" subtitle="Todas las haciendas, últimas 8 semanas">
          <BarsChart data={payroll} xKey="semana" money series={[{ key: "total", label: "Nómina", color: "var(--chart-1)" }]} />
        </Card>
        <Card title="Plantas por hacienda" subtitle="Inventario actual">
          <BarsChart data={plantsByH} xKey="hacienda" series={[{ key: "plantas", label: "Plantas", color: "var(--chart-1)" }]} height={240} />
        </Card>
        <Card title="Máquinas esta semana" action={<Link href="/maquinaria" className="btn btn-ghost btn-sm">Maquinaria →</Link>}>
          <MachineList ws={ws} we={we} maquinas={maquinas} />
        </Card>
      </div>
    </>
  );
}

async function MachineList({ ws, we, maquinas }: { ws: string; we: string; maquinas: { id: number; name: string; color: string; ownership: string }[] }) {
  const rows = await db.select({ id: t.maquinaRegistros.maquinaId, h: sql<number>`SUM(${t.maquinaRegistros.hours})`.mapWith(Number) }).from(t.maquinaRegistros).where(between(t.maquinaRegistros.date, ws, we)).groupBy(t.maquinaRegistros.maquinaId);
  if (!maquinas.length) return <p className="text-muted">No hay máquinas registradas.</p>;
  const max = Math.max(1, ...rows.map((r) => r.h));
  return (
    <ul className="space-y-3">{maquinas.map((m) => {
      const h = rows.find((r) => r.id === m.id)?.h ?? 0;
      return (
        <li key={m.id}>
          <Link href={`/maquinaria/${m.id}`} className="block hover:opacity-80">
            <div className="mb-1 flex justify-between text-base"><span className="font-medium">{m.name} <span className="text-sm text-muted">({m.ownership})</span></span><span className="font-semibold tabular-nums">{fmtNum(h)} h</span></div>
            <div className="h-2.5 rounded-full bg-surface-2"><div className="h-full rounded-full bg-primary" style={{ width: `${(h / max) * 100}%` }} /></div>
          </Link>
        </li>
      );
    })}</ul>
  );
}
