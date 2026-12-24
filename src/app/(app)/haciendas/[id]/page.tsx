import { requireUser } from "@/lib/auth";
import { and, eq, sql } from "drizzle-orm";
import { Users, Wallet, Sprout, Bug, Settings2 } from "lucide-react";
import { db, t } from "@/db";
import { getHacienda } from "@/lib/queries/common";
import { payrollByWeek, payrollForWeek, plantSummary } from "@/lib/queries/haciendas";
import { addDays, monthStart, today, weekStart } from "@/lib/dates";
import { fmtDate, fmtMoney, fmtNum } from "@/lib/format";
import { Card, Stat } from "@/components/ui";
import { BarsChart } from "@/components/charts";
import { ConfirmButton } from "@/components/client";
import { HaciendaForm } from "../hacienda-form";
import { archiveHacienda } from "../actions";

export default async function HaciendaResumen({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const id = Number((await params).id);
  const h = (await getHacienda(id))!;
  const now = today();
  const ws = weekStart(now);
  const [[workers], payroll, weeks, plants] = await Promise.all([
    db.select({ n: sql<number>`COUNT(*)`.mapWith(Number) }).from(t.trabajadores).where(and(eq(t.trabajadores.haciendaId, id), eq(t.trabajadores.active, true))),
    payrollForWeek(id, ws),
    payrollByWeek([id], addDays(ws, -7 * 11), addDays(ws, 6)),
    plantSummary(id, monthStart(now), now),
  ]);
  const weekData = Array.from({ length: 12 }, (_, i) => {
    const w = addDays(ws, -7 * (11 - i));
    return { semana: fmtDate(w, { year: false }), total: Math.round(weeks.find((x) => x.week === w)?.total ?? 0) };
  });
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Personal activo" value={workers.n} icon={Users} href={`/haciendas/${id}/personal`} />
        <Stat label="Nómina de esta semana" value={fmtMoney(payroll.total)} hint={`Pagado: ${fmtMoney(payroll.paid)}`} icon={Wallet} tone="yellow" href={`/haciendas/${id}/nomina`} />
        <Stat label="Plantas en inventario" value={fmtNum(plants.stock)} icon={Sprout} href={`/haciendas/${id}/plantas`} />
        <Stat label="Enfermas / mutaciones (mes)" value={`${fmtNum(plants.period.enferma)} / ${fmtNum(plants.period.mutacion)}`} icon={Bug} tone="red" href={`/haciendas/${id}/plantas`} />
      </div>
      <div className="grid gap-6 xl:grid-cols-3">
        <Card title="Nómina por semana" subtitle="Últimas 12 semanas, según la asistencia" className="xl:col-span-2">
          <BarsChart data={weekData} xKey="semana" money series={[{ key: "total", label: "Nómina", color: "var(--chart-1)" }]} />
        </Card>
        <Card title="Plantas por variedad" subtitle="Inventario actual">
          {plants.varieties.length === 0 ? <p className="text-muted">Sin registros de plantas.</p> : (
            <ul className="space-y-3">
              {plants.varieties.slice(0, 8).map((v) => (
                <li key={v.variety} className="flex items-center justify-between gap-3 text-base">
                  <span className="truncate text-ink">{v.variety}</span>
                  <span className="font-semibold tabular-nums">{fmtNum(v.stock)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      <details className="card">
        <summary className="flex cursor-pointer items-center gap-2 text-lg font-semibold"><Settings2 className="h-5 w-5 text-primary" /> Editar datos de la hacienda</summary>
        <div className="mt-5"><HaciendaForm h={h} /></div>
        <form className="mt-6 border-t border-line pt-4">
          <input type="hidden" name="id" value={h.id} />
          <ConfirmButton formAction={archiveHacienda} message="¿Archivar esta hacienda? Dejará de aparecer en el menú, pero sus datos se guardan.">Archivar hacienda</ConfirmButton>
        </form>
      </details>
    </div>
  );
}
