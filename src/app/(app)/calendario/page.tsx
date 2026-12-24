import { requireUser } from "@/lib/auth";
import Link from "next/link";
import { ChevronLeft, ChevronRight, CalendarDays, Check, Trash2 } from "lucide-react";
import { db, t } from "@/db";
import { eq } from "drizzle-orm";
import { calendarItems, EVENT_KINDS } from "@/lib/queries/calendar";
import { listHaciendas } from "@/lib/queries/common";
import { addDays, addMonths, monthEnd, today, weekStart } from "@/lib/dates";
import { MESES, fmtDateLong } from "@/lib/format";
import { Card, Field, PageHeader } from "@/components/ui";
import { ConfirmButton, SubmitButton } from "@/components/client";
import { deleteEvento, saveEvento, toggleEvento } from "./actions";

export const metadata = { title: "Calendario" };

export default async function CalendarioPage({ searchParams }: { searchParams: Promise<{ mes?: string; dia?: string; editar?: string }> }) {
  await requireUser();
  const sp = await searchParams;
  const now = today();
  const month = /^\d{4}-\d{2}$/.test(sp.mes ?? "") ? `${sp.mes}-01` : now.slice(0, 7) + "-01";
  const gridStart = weekStart(month);
  const gridEnd = addDays(weekStart(monthEnd(month)), 6);
  const [items, haciendas] = await Promise.all([calendarItems(gridStart, gridEnd), listHaciendas()]);
  const days: string[] = [];
  for (let d = gridStart; d <= gridEnd; d = addDays(d, 1)) days.push(d);
  const selected = sp.dia && /^\d{4}-\d{2}-\d{2}$/.test(sp.dia) ? sp.dia : now.slice(0, 7) === month.slice(0, 7) ? now : month;
  const editing = sp.editar ? (await db.select().from(t.eventos).where(eq(t.eventos.id, Number(sp.editar))))[0] : undefined;
  const ym = month.slice(0, 7);
  const title = `${MESES[Number(ym.slice(5)) - 1]} ${ym.slice(0, 4)}`;
  const dayItems = items.filter((i) => i.date === selected);
  const upcoming = items.filter((i) => i.date >= now && !i.done).slice(0, 8);

  return (
    <>
      <PageHeader title="Calendario" subtitle="Entregas, pagos programados, mantenimientos y otras fechas importantes." />
      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2" title={<span className="capitalize">{title}</span>} icon={CalendarDays} action={
          <div className="flex gap-1">
            <Link className="btn btn-secondary btn-sm" href={`?mes=${addMonths(month, -1).slice(0, 7)}`} aria-label="Mes anterior"><ChevronLeft className="h-5 w-5" /></Link>
            <Link className="btn btn-secondary btn-sm" href={`?mes=${now.slice(0, 7)}`}>Hoy</Link>
            <Link className="btn btn-secondary btn-sm" href={`?mes=${addMonths(month, 1).slice(0, 7)}`} aria-label="Mes siguiente"><ChevronRight className="h-5 w-5" /></Link>
          </div>
        }>
          <div className="grid grid-cols-7 gap-1 text-center text-sm font-semibold text-muted">
            {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((d) => <div key={d} className="py-2">{d}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {days.map((d) => {
              const its = items.filter((i) => i.date === d);
              const out = d.slice(0, 7) !== ym;
              const isToday = d === now, isSel = d === selected;
              return (
                <Link key={d} href={`?mes=${ym}&dia=${d}`} className={`min-h-20 rounded-xl border p-1.5 text-left transition-colors sm:min-h-24 ${isSel ? "border-primary bg-primary-soft" : "border-line hover:bg-surface-2"} ${out ? "opacity-40" : ""}`}>
                  <span className={`inline-grid h-7 w-7 place-items-center rounded-full text-sm font-bold ${isToday ? "bg-primary text-primary-ink" : "text-ink"}`}>{Number(d.slice(8))}</span>
                  <div className="mt-1 space-y-0.5">
                    {its.slice(0, 3).map((i) => (
                      <div key={i.key} className={`truncate rounded px-1 text-xs font-medium text-white ${i.done ? "line-through opacity-60" : ""}`} style={{ background: EVENT_KINDS[i.kind]?.color ?? "#546e7a" }}>{i.title}</div>
                    ))}
                    {its.length > 3 && <div className="text-xs text-muted">+{its.length - 3} más</div>}
                  </div>
                </Link>
              );
            })}
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            {Object.entries(EVENT_KINDS).map(([k, v]) => <span key={k} className="flex items-center gap-1.5 text-sm"><span className="dot" style={{ background: v.color }} />{v.label}</span>)}
          </div>
        </Card>

        <div className="space-y-6">
          <Card title={<span className="first-letter:uppercase">{fmtDateLong(selected)}</span>}>
            {dayItems.length === 0 ? <p className="text-muted">Nada programado este día.</p> : (
              <ul className="space-y-2">{dayItems.map((i) => (
                <li key={i.key} className="rounded-xl border border-line p-3">
                  <div className="flex items-start gap-2">
                    <span className="dot mt-1.5" style={{ background: EVENT_KINDS[i.kind]?.color }} />
                    <div className="min-w-0 flex-1">
                      <p className={`font-semibold ${i.done ? "line-through opacity-60" : ""}`}>{i.time && <span className="text-muted">{i.time} · </span>}{i.href ? <Link href={i.href} className="hover:underline">{i.title}</Link> : i.title}</p>
                      <p className="text-sm text-muted">{EVENT_KINDS[i.kind]?.label}</p>
                      {i.description && <p className="mt-1 text-sm">{i.description}</p>}
                    </div>
                  </div>
                  {i.id && (
                    <form className="mt-2 flex gap-1">
                      <input type="hidden" name="id" value={i.id} /><input type="hidden" name="mes" value={ym} />
                      <button formAction={toggleEvento} className="btn btn-secondary btn-sm"><Check className="h-4 w-4" />{i.done ? "Pendiente" : "Hecho"}</button>
                      <Link href={`?mes=${ym}&dia=${selected}&editar=${i.id}#form`} className="btn btn-ghost btn-sm">Editar</Link>
                      <ConfirmButton formAction={deleteEvento} message="¿Eliminar este evento?"><Trash2 className="h-4 w-4" /></ConfirmButton>
                    </form>
                  )}
                </li>
              ))}</ul>
            )}
          </Card>
          <div id="form">
            <Card title={editing ? "Editar fecha" : "Agregar fecha importante"}>
              <form action={saveEvento} className="space-y-4" key={editing?.id ?? selected}>
                {editing && <input type="hidden" name="id" value={editing.id} />}
                {editing?.done && <input type="hidden" name="done" value="on" />}
                <Field label="¿Qué es? *"><input className="input" name="title" defaultValue={editing?.title} required placeholder="Ej. Entrega de 5.000 plantas" /></Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Fecha *"><input type="date" className="input" name="date" defaultValue={editing?.date ?? selected} required /></Field>
                  <Field label="Hora"><input type="time" className="input" name="time" defaultValue={editing?.time ?? ""} /></Field>
                </div>
                <Field label="Tipo"><select className="input" name="kind" defaultValue={editing?.kind ?? "entrega"}>{Object.entries(EVENT_KINDS).filter(([k]) => k !== "orden").map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></Field>
                <Field label="Hacienda"><select className="input" name="haciendaId" defaultValue={editing?.haciendaId ?? ""}><option value="">—</option>{haciendas.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}</select></Field>
                <Field label="Detalle"><textarea className="input min-h-16" name="description" defaultValue={editing?.description ?? ""} /></Field>
                <SubmitButton>Guardar</SubmitButton>
              </form>
            </Card>
          </div>
          <Card title="Próximas fechas">
            {upcoming.length === 0 ? <p className="text-muted">No hay fechas próximas.</p> : (
              <ul className="space-y-2">{upcoming.map((i) => (
                <li key={i.key} className="flex items-center gap-2 text-base"><span className="dot" style={{ background: EVENT_KINDS[i.kind]?.color }} /><span className="w-20 shrink-0 text-sm text-muted">{i.date.slice(8)}/{i.date.slice(5, 7)}</span><span className="truncate">{i.title}</span></li>
              ))}</ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
