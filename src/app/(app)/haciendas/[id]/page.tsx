import { requireUser } from "@/lib/auth";
import { and, eq, sql } from "drizzle-orm";
import { Users, Wallet, Sprout, Bug, Settings2, Archive, Trash2, RotateCcw } from "lucide-react";
import { db, t } from "@/db";
import { getHacienda } from "@/lib/queries/common";
import { payrollByWeek, payrollForWeek, plantSummary } from "@/lib/queries/haciendas";
import { addDays, monthStart, today, weekStart } from "@/lib/dates";
import { fmtDate, fmtMoney, fmtNum } from "@/lib/format";
import { Card, Stat } from "@/components/ui";
import { BarsChart } from "@/components/charts";
import { ConfirmButton, SubmitButton } from "@/components/client";
import { HaciendaForm } from "../hacienda-form";
import { archiveHacienda, deleteHacienda, restoreHacienda } from "../actions";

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
      {!h.active && (
        <form action={restoreHacienda} className="flex flex-wrap items-center gap-3 rounded-2xl border border-warning/40 bg-accent-soft px-5 py-4">
          <input type="hidden" name="id" value={h.id} />
          <Archive className="h-6 w-6 text-warning" />
          <p className="flex-1 text-base font-medium text-ink">Esta hacienda está archivada: no aparece en el menú ni en el inicio.</p>
          <SubmitButton className="btn btn-secondary"><RotateCcw className="h-4 w-4" /> Restaurar</SubmitButton>
        </form>
      )}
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
      </details>
      <details className="card">
        <summary className="flex cursor-pointer items-center gap-2 text-lg font-semibold"><Archive className="h-5 w-5 text-muted" /> Archivar o eliminar la hacienda</summary>
        <DangerZone h={h} />
      </details>
    </div>
  );
}

async function DangerZone({ h }: { h: { id: number; name: string; active: boolean } }) {
  const count = (table: typeof t.trabajadores | typeof t.asistencias | typeof t.pagosNomina | typeof t.plantMovimientos) =>
    db.select({ n: sql<number>`COUNT(*)`.mapWith(Number) }).from(table).where(eq(table.haciendaId, h.id)).then((r) => r[0]?.n ?? 0);
  const [personal, asistencia, nomina, plantas, [finanzas]] = await Promise.all([
    count(t.trabajadores), count(t.asistencias), count(t.pagosNomina), count(t.plantMovimientos),
    db.select({ n: sql<number>`COUNT(*)`.mapWith(Number) }).from(t.movimientos).where(and(eq(t.movimientos.haciendaId, h.id), eq(t.movimientos.source, "nomina"))),
  ]);
  return (
    <div className="mt-5 grid gap-6 lg:grid-cols-2">
      {h.active && (
        <form className="rounded-xl border border-line p-5">
          <input type="hidden" name="id" value={h.id} />
          <h3 className="text-lg font-semibold">Archivar</h3>
          <p className="mt-1 text-base text-muted">Deja de aparecer en el menú, el inicio y los totales, pero <b>no se borra nada</b>. Puedes restaurarla cuando quieras desde Haciendas.</p>
          <div className="mt-4">
            <ConfirmButton className="btn btn-secondary" formAction={archiveHacienda} message="¿Archivar esta hacienda? Sus datos se guardan y puedes restaurarla.">
              <Archive className="h-4 w-4" /> Archivar hacienda
            </ConfirmButton>
          </div>
        </form>
      )}
      <form action={deleteHacienda} className="rounded-xl border border-danger/40 bg-danger-soft/40 p-5">
        <input type="hidden" name="id" value={h.id} />
        <h3 className="text-lg font-semibold text-danger">Eliminar para siempre</h3>
        <p className="mt-1 text-base text-ink">Se borra la hacienda y todo lo que tiene. <b>No se puede deshacer.</b></p>
        <ul className="mt-3 list-disc space-y-0.5 pl-6 text-base text-ink">
          <li>{fmtNum(personal)} trabajador(es)</li>
          <li>{fmtNum(asistencia)} día(s) de asistencia</li>
          <li>{fmtNum(nomina)} pago(s) de nómina</li>
          <li>{fmtNum(plantas)} registro(s) de plantas</li>
          <li>{fmtNum(finanzas?.n ?? 0)} egreso(s) de nómina en Finanzas</li>
        </ul>
        <p className="mt-2 text-sm text-muted">Los demás movimientos de Finanzas y eventos del calendario se conservan, pero ya no dirán a qué hacienda pertenecían.</p>
        <label className="mt-4 block">
          <span className="label">Para confirmar, escribe el nombre: <b>{h.name}</b></span>
          <input name="confirmName" className="input" autoComplete="off" required />
        </label>
        <div className="mt-4">
          <ConfirmButton className="btn btn-danger" message={`¿Eliminar "${h.name}" y todos sus datos para siempre?`}>
            <Trash2 className="h-4 w-4" /> Eliminar hacienda
          </ConfirmButton>
        </div>
      </form>
    </div>
  );
}
