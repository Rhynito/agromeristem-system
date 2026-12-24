import { requireUser } from "@/lib/auth";
import Link from "next/link";
import { and, between, eq, sql } from "drizzle-orm";
import { MapPin, Sprout, Users, Wallet, Plus, Archive, RotateCcw, CalendarClock } from "lucide-react";
import { db, t } from "@/db";
import { listHaciendas } from "@/lib/queries/common";
import { today, weekStart, addDays, DIAS_SEMANA } from "@/lib/dates";
import { SubmitButton } from "@/components/client";
import { restoreHacienda } from "./actions";
import { fmtMoney, fmtNum } from "@/lib/format";
import { Card, Empty, PageHeader } from "@/components/ui";
import { HaciendaForm } from "./hacienda-form";

export const metadata = { title: "Haciendas" };

export default async function HaciendasPage({ searchParams }: { searchParams: Promise<{ nueva?: string }> }) {
  await requireUser();
  const { nueva } = await searchParams;
  const [haciendas, archived] = await Promise.all([
    listHaciendas(),
    db.select().from(t.haciendas).where(eq(t.haciendas.active, false)).orderBy(t.haciendas.name),
  ]);
  const ws = weekStart(today());
  const [workers, stock, payroll] = await Promise.all([
    db.select({ h: t.trabajadores.haciendaId, n: sql<number>`COUNT(*)`.mapWith(Number) }).from(t.trabajadores).where(eq(t.trabajadores.active, true)).groupBy(t.trabajadores.haciendaId),
    db.select({
      h: t.plantMovimientos.haciendaId,
      n: sql<number>`SUM(CASE ${t.plantMovimientos.type} WHEN 'entrada' THEN ${t.plantMovimientos.quantity} WHEN 'salida' THEN -${t.plantMovimientos.quantity} WHEN 'descarte' THEN -${t.plantMovimientos.quantity} ELSE 0 END)`.mapWith(Number),
    }).from(t.plantMovimientos).groupBy(t.plantMovimientos.haciendaId),
    db.select({ h: t.asistencias.haciendaId, n: sql<number>`SUM(${t.asistencias.quantity} * ${t.asistencias.rate})`.mapWith(Number) })
      .from(t.asistencias).where(and(between(t.asistencias.date, ws, addDays(ws, 6)))).groupBy(t.asistencias.haciendaId),
  ]);
  const get = (rows: { h: number; n: number }[], id: number) => rows.find((r) => r.h === id)?.n ?? 0;

  return (
    <>
      <PageHeader
        title="Haciendas"
        subtitle="Elige una hacienda para ver su personal, asistencia, nómina e inventario de plantas."
        actions={<Link href="?nueva=1#nueva" className="btn btn-primary"><Plus className="h-5 w-5" /> Nueva hacienda</Link>}
      />
      {haciendas.length === 0 ? (
        <Empty icon={Sprout} title="Todavía no hay haciendas">Crea la primera con el formulario de abajo.</Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {haciendas.map((h) => (
            <Link key={h.id} href={`/haciendas/${h.id}`} className="card group block transition-colors hover:border-primary/50">
              <div className="flex items-center gap-3">
                <span className="grid h-12 w-12 place-items-center rounded-xl text-xl font-bold text-white" style={{ background: h.color }}>{h.name[0]}</span>
                <div className="min-w-0">
                  <h2 className="truncate text-xl font-bold text-ink group-hover:text-primary">{h.name}</h2>
                  {h.location && <p className="flex items-center gap-1 truncate text-sm text-muted"><MapPin className="h-4 w-4" />{h.location}</p>}
                  {h.payDay != null && <p className="flex items-center gap-1 text-sm text-muted"><CalendarClock className="h-4 w-4" />Paga los {DIAS_SEMANA[h.payDay].toLowerCase()}</p>}
                </div>
              </div>
              <dl className="mt-5 grid grid-cols-3 gap-3 text-center">
                <div className="rounded-xl bg-surface-2 p-3"><Users className="mx-auto h-5 w-5 text-primary" /><dt className="mt-1 text-xs text-muted">Personal</dt><dd className="text-lg font-bold tabular-nums">{get(workers, h.id)}</dd></div>
                <div className="rounded-xl bg-surface-2 p-3"><Sprout className="mx-auto h-5 w-5 text-primary" /><dt className="mt-1 text-xs text-muted">Plantas</dt><dd className="text-lg font-bold tabular-nums">{fmtNum(get(stock, h.id))}</dd></div>
                <div className="rounded-xl bg-surface-2 p-3"><Wallet className="mx-auto h-5 w-5 text-primary" /><dt className="mt-1 text-xs text-muted">Nómina semana</dt><dd className="text-lg font-bold tabular-nums">{fmtMoney(get(payroll, h.id))}</dd></div>
              </dl>
            </Link>
          ))}
        </div>
      )}
      {archived.length > 0 && (
        <Card title="Haciendas archivadas" subtitle="No aparecen en el menú ni en los totales. Sus datos siguen guardados." icon={Archive} className="mt-8">
          <ul className="divide-y divide-line">
            {archived.map((h) => (
              <li key={h.id} className="flex flex-wrap items-center gap-3 py-3">
                <span className="dot" style={{ background: h.color }} />
                <span className="flex-1 text-base font-semibold">{h.name}</span>
                <Link href={`/haciendas/${h.id}`} className="btn btn-ghost btn-sm">Ver o eliminar</Link>
                <form action={restoreHacienda}>
                  <input type="hidden" name="id" value={h.id} />
                  <SubmitButton className="btn btn-secondary btn-sm"><RotateCcw className="h-4 w-4" /> Restaurar</SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <div id="nueva" className="mt-8">
        <Card title="Agregar una hacienda" subtitle={nueva ? "Llena los datos y pulsa Crear." : undefined}>
          <HaciendaForm />
        </Card>
      </div>
    </>
  );
}
