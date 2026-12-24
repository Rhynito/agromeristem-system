import { requireUser } from "@/lib/auth";
import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { TrendingUp, TrendingDown, Scale, HandCoins, Upload, Plus, Wallet, ArrowRight } from "lucide-react";
import { db, t } from "@/db";
import { byCategory, monthlyTotals, topWithOther, totals } from "@/lib/queries/finanzas";
import { pendingPayroll } from "@/lib/queries/haciendas";
import { listHaciendas } from "@/lib/queries/common";
import { addDays, addMonths, lastMonths, today, weekStart } from "@/lib/dates";
import { fmtDate, fmtMoney, fmtMonth } from "@/lib/format";
import { Card, PageHeader, Stat } from "@/components/ui";
import { BarsChart, DonutChart, LinesChart } from "@/components/charts";
import { PeriodFilter, periodFromParams } from "@/components/period-filter";

export const metadata = { title: "Finanzas" };

export default async function FinanzasPage({ searchParams }: { searchParams: Promise<{ desde?: string; hasta?: string }> }) {
  await requireUser();
  const sp = await searchParams;
  const { from, to } = periodFromParams(sp, addMonths(today(), -11));
  const [tot, monthly, egCat, inCat, porCobrar, ultimos, pending, haciendas] = await Promise.all([
    totals(from, to), monthlyTotals(from, to), byCategory("egreso", from, to), byCategory("ingreso", from, to),
    db.select({ s: sql<number>`COALESCE(SUM(${t.ordenesTrabajo.total}),0)`.mapWith(Number) }).from(t.ordenesTrabajo).where(eq(t.ordenesTrabajo.status, "terminada")),
    db.select().from(t.movimientos).orderBy(desc(t.movimientos.date), desc(t.movimientos.id)).limit(8),
    pendingPayroll(8),
    listHaciendas(),
  ]);
  const hName = new Map(haciendas.map((h) => [h.id, h]));
  const porPagar = pending.filter((p) => p.pending > 0).sort((a, b) => b.week.localeCompare(a.week));
  const totalPorPagar = porPagar.reduce((a, p) => a + p.pending, 0);
  const thisWeek = weekStart(today());
  const months = lastMonths(Math.min(24, Math.max(1, monthDiff(from, to) + 1)), to);
  let running = 0;
  const data = months.map((m) => {
    const g = (k: string) => Math.round(monthly.filter((x) => x.month === m && x.type === k).reduce((a, x) => a + x.total, 0));
    running += g("ingreso") - g("egreso");
    return { mes: fmtMonth(m), ingresos: g("ingreso"), egresos: g("egreso"), saldo: running };
  });
  const balance = tot.ingresos - tot.egresos;

  return (
    <>
      <PageHeader title="Finanzas" subtitle={`Del ${fmtDate(from)} al ${fmtDate(to)}`}
        actions={<>
          <Link href="/finanzas/movimientos?nuevo=egreso#form" className="btn btn-secondary"><Plus className="h-5 w-5" /> Gasto</Link>
          <Link href="/finanzas/movimientos?nuevo=ingreso#form" className="btn btn-secondary"><Plus className="h-5 w-5" /> Ingreso</Link>
          <Link href="/finanzas/importar" className="btn btn-primary"><Upload className="h-5 w-5" /> Importar SRI / banco</Link>
        </>} />
      <div className="mb-6"><PeriodFilter from={from} to={to} /></div>
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        <Stat label="Ingresos" value={fmtMoney(tot.ingresos)} icon={TrendingUp} tone="green" href={`/finanzas/movimientos?tipo=ingreso&desde=${from}&hasta=${to}`} />
        <Stat label="Gastos" value={fmtMoney(tot.egresos)} icon={TrendingDown} tone="red" href={`/finanzas/movimientos?tipo=egreso&desde=${from}&hasta=${to}`} />
        <Stat label="Resultado (ingresos − gastos)" value={fmtMoney(balance)} icon={Scale} tone={balance >= 0 ? "green" : "red"} />
        <Stat label="Por cobrar (órdenes terminadas)" value={fmtMoney(porCobrar[0]?.s ?? 0)} icon={HandCoins} tone="yellow" href="/maquinaria/ordenes?estado=terminada" />
        <Stat label="Nómina por pagar" value={fmtMoney(totalPorPagar)} hint={porPagar.length ? `${porPagar.reduce((a, p) => a + p.people, 0)} pago(s) pendiente(s)` : "Todo pagado"} icon={Wallet} tone={totalPorPagar > 0 ? "orange" : "green"} href="#nomina" />
      </div>
      <Card id="nomina" title="Nómina por pagar" subtitle="Lo trabajado según la asistencia que todavía no está marcado como pagado (últimas 8 semanas)" icon={Wallet} className="mb-6">
        {porPagar.length === 0 ? (
          <p className="rounded-xl bg-primary-soft px-4 py-3 text-base font-medium text-primary">✅ No hay nómina pendiente de pago.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Hacienda</th><th>Semana</th><th className="num">Total</th><th className="num">Ya pagado</th><th className="num">Por pagar</th><th></th></tr></thead>
              <tbody>{porPagar.map((p) => {
                const h = hName.get(p.haciendaId);
                return (
                  <tr key={`${p.haciendaId}-${p.week}`}>
                    <td><span className="flex items-center gap-2 font-semibold"><span className="dot" style={{ background: h?.color }} />{h?.name}</span></td>
                    <td className="whitespace-nowrap">{fmtDate(p.week, { year: false })} al {fmtDate(addDays(p.week, 6), { year: false })}{p.week === thisWeek && <span className="ml-2 text-sm text-muted">(esta semana)</span>}</td>
                    <td className="num">{fmtMoney(p.total)}</td>
                    <td className="num">{fmtMoney(p.paid)}</td>
                    <td className="num font-bold text-warning">{fmtMoney(p.pending)}</td>
                    <td className="text-right"><Link href={`/haciendas/${p.haciendaId}/nomina?semana=${p.week}`} className="btn btn-ghost btn-sm">Pagar <ArrowRight className="h-4 w-4" /></Link></td>
                  </tr>
                );
              })}</tbody>
              <tfoot><tr><td colSpan={4}>Total por pagar</td><td className="num">{fmtMoney(totalPorPagar)}</td><td></td></tr></tfoot>
            </table>
          </div>
        )}
      </Card>
      <div className="grid gap-6 xl:grid-cols-3">
        <Card title="Ingresos y gastos por mes" className="xl:col-span-2">
          <BarsChart data={data} xKey="mes" money series={[{ key: "ingresos", label: "Ingresos", color: "var(--chart-in)" }, { key: "egresos", label: "Gastos", color: "var(--chart-out)" }]} />
        </Card>
        <Card title="¿En qué se gasta?" subtitle="Gastos por categoría">
          <DonutChart money data={topWithOther(egCat)} />
        </Card>
        <Card title="Resultado acumulado" subtitle="Suma de ingresos menos gastos, mes a mes" className="xl:col-span-2">
          <LinesChart data={data} xKey="mes" money series={[{ key: "saldo", label: "Acumulado", color: "var(--chart-2)" }]} />
        </Card>
        <Card title="¿De dónde entra el dinero?" subtitle="Ingresos por categoría">
          <DonutChart money data={topWithOther(inCat)} />
        </Card>
      </div>
      <Card title="Últimos movimientos" className="mt-6" action={<Link href="/finanzas/movimientos" className="btn btn-ghost btn-sm">Ver todos →</Link>}>
        <ul className="divide-y divide-line">
          {ultimos.map((m) => (
            <li key={m.id} className="flex items-center gap-3 py-3">
              <span className={`grid h-9 w-9 place-items-center rounded-full ${m.type === "ingreso" ? "bg-primary-soft text-primary" : "bg-danger-soft text-danger"}`}>{m.type === "ingreso" ? <TrendingUp className="h-5 w-5" /> : <TrendingDown className="h-5 w-5" />}</span>
              <div className="min-w-0 flex-1"><p className="truncate font-medium">{m.description}</p><p className="text-sm text-muted">{fmtDate(m.date)}</p></div>
              <span className={`font-bold tabular-nums ${m.type === "ingreso" ? "text-primary" : "text-danger"}`}>{m.type === "ingreso" ? "+" : "−"}{fmtMoney(m.amount)}</span>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}

function monthDiff(a: string, b: string) {
  return (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7));
}
