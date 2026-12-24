import { requireUser } from "@/lib/auth";
import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { TrendingUp, TrendingDown, Scale, HandCoins, Upload, Plus } from "lucide-react";
import { db, t } from "@/db";
import { byCategory, monthlyTotals, topWithOther, totals } from "@/lib/queries/finanzas";
import { addMonths, lastMonths, today } from "@/lib/dates";
import { fmtDate, fmtMoney, fmtMonth } from "@/lib/format";
import { Card, PageHeader, Stat } from "@/components/ui";
import { BarsChart, DonutChart, LinesChart } from "@/components/charts";
import { PeriodFilter, periodFromParams } from "@/components/period-filter";

export const metadata = { title: "Finanzas" };

export default async function FinanzasPage({ searchParams }: { searchParams: Promise<{ desde?: string; hasta?: string }> }) {
  await requireUser();
  const sp = await searchParams;
  const { from, to } = periodFromParams(sp, addMonths(today(), -11));
  const [tot, monthly, egCat, inCat, porCobrar, ultimos] = await Promise.all([
    totals(from, to), monthlyTotals(from, to), byCategory("egreso", from, to), byCategory("ingreso", from, to),
    db.select({ s: sql<number>`COALESCE(SUM(${t.ordenesTrabajo.total}),0)`.mapWith(Number) }).from(t.ordenesTrabajo).where(eq(t.ordenesTrabajo.status, "terminada")),
    db.select().from(t.movimientos).orderBy(desc(t.movimientos.date), desc(t.movimientos.id)).limit(8),
  ]);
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
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Ingresos" value={fmtMoney(tot.ingresos)} icon={TrendingUp} tone="green" href={`/finanzas/movimientos?tipo=ingreso&desde=${from}&hasta=${to}`} />
        <Stat label="Gastos" value={fmtMoney(tot.egresos)} icon={TrendingDown} tone="red" href={`/finanzas/movimientos?tipo=egreso&desde=${from}&hasta=${to}`} />
        <Stat label="Resultado (ingresos − gastos)" value={fmtMoney(balance)} icon={Scale} tone={balance >= 0 ? "green" : "red"} />
        <Stat label="Por cobrar (órdenes terminadas)" value={fmtMoney(porCobrar[0]?.s ?? 0)} icon={HandCoins} tone="yellow" href="/maquinaria/ordenes?estado=terminada" />
      </div>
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
