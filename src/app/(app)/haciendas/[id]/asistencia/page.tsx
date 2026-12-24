import { requireUser } from "@/lib/auth";
import Link from "next/link";
import { and, asc, between, eq } from "drizzle-orm";
import { CalendarCheck, Copy } from "lucide-react";
import { db, t } from "@/db";
import { listLabores } from "@/lib/queries/common";
import { addDays, weekDays } from "@/lib/dates";
import { Card, Empty } from "@/components/ui";
import { SubmitButton } from "@/components/client";
import { WeekNav, weekFromParam } from "@/components/week-nav";
import { copyPreviousWeek, saveAsistencia } from "../../actions";
import { AttendanceGrid } from "./grid";

export default async function AsistenciaPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ semana?: string }> }) {
  await requireUser();
  const id = Number((await params).id);
  const week = weekFromParam((await searchParams).semana);
  const days = weekDays(week);
  const [workers, labores, rows] = await Promise.all([
    db.select().from(t.trabajadores).where(and(eq(t.trabajadores.haciendaId, id), eq(t.trabajadores.active, true))).orderBy(asc(t.trabajadores.name)),
    listLabores(),
    db.select().from(t.asistencias).where(and(eq(t.asistencias.haciendaId, id), between(t.asistencias.date, week, addDays(week, 6)))),
  ]);
  const initial = Object.fromEntries(rows.map((r) => [`${r.trabajadorId}_${r.date}`, { laborId: r.laborId, quantity: r.quantity }]));

  return (
    <Card
      title="Asistencia de la semana"
      subtitle="Marca la casilla de los días que vino cada persona: se pone su labor habitual. Si ese día hizo otra cosa, cámbiala abajo."
      icon={CalendarCheck}
      action={<WeekNav week={week} />}
    >
      {workers.length === 0 ? (
        <Empty title="No hay personal activo">Agrega personas en la pestaña <Link href={`/haciendas/${id}/personal`} className="font-semibold text-primary underline">Personal</Link>.</Empty>
      ) : (
        <>
          <form action={saveAsistencia} key={week}>
            <input type="hidden" name="haciendaId" value={id} />
            <input type="hidden" name="week" value={week} />
            <AttendanceGrid
              workers={workers.map((w) => ({ id: w.id, name: w.name, defaultLaborId: w.defaultLaborId, customRate: w.customRate }))}
              labores={labores.map((l) => ({ id: l.id, name: l.name, color: l.color, payType: l.payType, defaultQty: l.defaultQty, rate: l.rate }))}
              days={days}
              initial={initial}
            />
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <SubmitButton className="btn btn-primary text-lg">Guardar asistencia</SubmitButton>
              <Link href={`/haciendas/${id}/nomina?semana=${week}`} className="btn btn-secondary">Ver nómina de esta semana →</Link>
            </div>
          </form>
          {rows.length === 0 && (
            <form action={copyPreviousWeek} className="mt-4">
              <input type="hidden" name="haciendaId" value={id} />
              <input type="hidden" name="week" value={week} />
              <SubmitButton className="btn btn-ghost btn-sm" pendingText="Copiando…"><Copy className="h-4 w-4" /> Copiar la semana anterior</SubmitButton>
            </form>
          )}
        </>
      )}
    </Card>
  );
}
