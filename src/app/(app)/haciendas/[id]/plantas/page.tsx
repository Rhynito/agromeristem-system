import { requireUser } from "@/lib/auth";
import Link from "next/link";
import { sql } from "drizzle-orm";
import { Sprout, ArrowDownToLine, ArrowUpFromLine, Bug, Dna, Trash2, Plus, Pencil } from "lucide-react";
import { db, t } from "@/db";
import { getHacienda } from "@/lib/queries/common";
import { PLANT_TYPES, plantLabel, plantSummary } from "@/lib/queries/haciendas";
import { lastMonths, today } from "@/lib/dates";
import { fmtDate, fmtMonth, fmtNum } from "@/lib/format";
import { Badge, Card, Empty, Field, FileLink, Stat } from "@/components/ui";
import { BarsChart } from "@/components/charts";
import { ConfirmButton, SubmitButton } from "@/components/client";
import { PeriodFilter, periodFromParams } from "@/components/period-filter";
import { PlantasPdf } from "@/components/reports";
import { deletePlantMovimiento, savePlantMovimiento } from "../../actions";

const toneOf = (k: string) => PLANT_TYPES.find((p) => p.key === k)?.tone ?? "gray";

export default async function PlantasPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ desde?: string; hasta?: string; editar?: string; tipo?: string }> }) {
  await requireUser();
  const id = Number((await params).id);
  const sp = await searchParams;
  const { from, to } = periodFromParams(sp, today().slice(0, 4) + "-01-01");
  const [h, s, varieties] = await Promise.all([
    getHacienda(id),
    plantSummary(id, from, to),
    db.selectDistinct({ v: t.plantMovimientos.variety }).from(t.plantMovimientos).orderBy(sql`1`),
  ]);
  const editing = s.list.find((m) => m.id === Number(sp.editar));
  const months = [...new Set([...lastMonths(1, to), ...s.monthly.map((m) => m.month)])].sort();
  const monthly = months.map((m) => {
    const g = (k: string) => s.monthly.filter((x) => x.month === m && x.type === k).reduce((a, x) => a + x.qty, 0);
    return { mes: fmtMonth(m), entrada: g("entrada"), salida: g("salida") + g("descarte"), enferma: g("enferma"), mutacion: g("mutacion") };
  });
  const period = `${fmtDate(from)} al ${fmtDate(to)}`;
  const defaultType = editing?.type ?? (PLANT_TYPES.some((p) => p.key === sp.tipo) ? sp.tipo : "entrada");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <PeriodFilter from={from} to={to} />
        <PlantasPdf data={{
          hacienda: h!.name, period, file: `plantas-${h!.name}-${from}-${to}.pdf`, stock: s.stock,
          totals: s.period,
          monthly: monthly.map((m) => ({ label: m.mes, entrada: m.entrada, salida: m.salida, enferma: m.enferma, mutacion: m.mutacion })),
          varieties: s.varieties,
          problems: s.problems.map((p) => ({ date: fmtDate(p.date), type: plantLabel(p.type), variety: p.variety, lot: p.lot ?? "", quantity: p.quantity, description: p.description ?? "" })),
          list: s.list.map((p) => ({ date: fmtDate(p.date), type: plantLabel(p.type), variety: p.variety, lot: p.lot ?? "", quantity: p.quantity, party: p.party ?? "" })),
        }} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        <Stat label="En inventario hoy" value={fmtNum(s.stock)} icon={Sprout} />
        <Stat label="Entradas" value={fmtNum(s.period.entrada)} hint="en el periodo" icon={ArrowDownToLine} />
        <Stat label="Salidas y descartes" value={fmtNum(s.period.salida + s.period.descarte)} hint={`${fmtNum(s.period.descarte)} descartadas`} icon={ArrowUpFromLine} tone="blue" />
        <Stat label="Enfermas" value={fmtNum(s.period.enferma)} icon={Bug} tone="yellow" />
        <Stat label="Mutaciones" value={fmtNum(s.period.mutacion)} icon={Dna} tone="red" />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card title="Movimientos por mes" subtitle={period} className="xl:col-span-2">
          <BarsChart data={monthly} xKey="mes" series={[
            { key: "entrada", label: "Entradas", color: "var(--chart-1)" },
            { key: "salida", label: "Salidas", color: "var(--chart-2)" },
            { key: "enferma", label: "Enfermas", color: "var(--chart-3)" },
            { key: "mutacion", label: "Mutaciones", color: "var(--chart-4)" },
          ]} />
        </Card>
        <div id="form">
          <Card title={editing ? "Editar registro" : "Registrar plantas"} icon={editing ? Pencil : Plus}>
            <form action={savePlantMovimiento} encType="multipart/form-data" className="space-y-4" key={editing?.id ?? defaultType}>
              <input type="hidden" name="haciendaId" value={id} />
              {editing && <input type="hidden" name="id" value={editing.id} />}
              <fieldset>
                <legend className="label">¿Qué pasó? *</legend>
                <div className="grid gap-2">
                  {PLANT_TYPES.map((p) => (
                    <label key={p.key} className="flex cursor-pointer items-center gap-3 rounded-xl border border-line px-3 py-2.5 text-base has-[:checked]:border-primary has-[:checked]:bg-primary-soft">
                      <input type="radio" name="type" value={p.key} defaultChecked={defaultType === p.key} className="h-5 w-5 accent-[var(--primary)]" />
                      {p.label}
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Fecha *"><input type="date" name="date" className="input" defaultValue={editing?.date ?? today()} required /></Field>
                <Field label="Cantidad *"><input name="quantity" className="input" inputMode="numeric" defaultValue={editing?.quantity ?? ""} required /></Field>
              </div>
              <Field label="Variedad *">
                <input name="variety" className="input" list="variedades" defaultValue={editing?.variety ?? ""} placeholder="Ej. Williams, Gran Enano" required />
                <datalist id="variedades">{varieties.map((v) => <option key={v.v} value={v.v} />)}</datalist>
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Lote"><input name="lot" className="input" defaultValue={editing?.lot ?? ""} /></Field>
                <Field label="Origen / destino"><input name="party" className="input" defaultValue={editing?.party ?? ""} placeholder="Laboratorio, cliente…" /></Field>
              </div>
              <Field label="Descripción" hint="Para enfermas y mutaciones: describe el problema (síntomas, hojas, color…).">
                <textarea name="description" className="input min-h-24" defaultValue={editing?.description ?? ""} />
              </Field>
              <Field label="Foto o archivo (opcional)"><input type="file" name="archivo" className="input" accept="image/*,application/pdf" /></Field>
              <div className="flex gap-2">
                <SubmitButton>{editing ? "Guardar cambios" : "Guardar registro"}</SubmitButton>
                {editing && <Link href="?" className="btn btn-secondary">Cancelar</Link>}
              </div>
            </form>
          </Card>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Inventario por variedad" subtitle="Acumulado desde el inicio">
          {s.varieties.length === 0 ? <Empty title="Sin datos" /> : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Variedad</th><th className="num">Entradas</th><th className="num">Salidas</th><th className="num">Desc.</th><th className="num">En inventario</th></tr></thead>
                <tbody>{s.varieties.map((v) => (
                  <tr key={v.variety}><td className="font-semibold">{v.variety}</td><td className="num">{fmtNum(v.entrada)}</td><td className="num">{fmtNum(v.salida)}</td><td className="num">{fmtNum(v.descarte)}</td><td className="num font-bold">{fmtNum(v.stock)}</td></tr>
                ))}</tbody>
                <tfoot><tr><td colSpan={4}>Total</td><td className="num">{fmtNum(s.stock)}</td></tr></tfoot>
              </table>
            </div>
          )}
        </Card>
        <Card title="Enfermas y mutaciones" subtitle="Problemas registrados en el periodo" icon={Bug}>
          {s.problems.length === 0 ? <p className="text-muted">No hay problemas registrados. 🌱</p> : (
            <ul className="space-y-3">
              {s.problems.slice(0, 8).map((p) => (
                <li key={p.id} className="rounded-xl border border-line p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={toneOf(p.type)}>{plantLabel(p.type)}</Badge>
                    <span className="font-semibold">{fmtNum(p.quantity)} × {p.variety}</span>
                    {p.lot && <span className="text-sm text-muted">Lote {p.lot}</span>}
                    <span className="ml-auto text-sm text-muted">{fmtDate(p.date)}</span>
                  </div>
                  {p.description && <p className="mt-2 text-base text-ink/90">{p.description}</p>}
                  <FileLink id={p.archivoId} label="foto" />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title="Todos los registros del periodo">
        {s.list.length === 0 ? <Empty icon={Sprout} title="No hay registros en este periodo" /> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Fecha</th><th>Tipo</th><th>Variedad</th><th>Lote</th><th>Origen / destino</th><th className="num">Cantidad</th><th></th></tr></thead>
              <tbody>{s.list.map((m) => (
                <tr key={m.id}>
                  <td className="whitespace-nowrap">{fmtDate(m.date)}</td>
                  <td><Badge tone={toneOf(m.type)}>{plantLabel(m.type)}</Badge></td>
                  <td>{m.variety}</td><td>{m.lot ?? "—"}</td><td>{m.party ?? "—"}</td>
                  <td className="num font-semibold">{fmtNum(m.quantity)}</td>
                  <td className="whitespace-nowrap text-right">
                    <form className="inline-flex gap-1">
                      <input type="hidden" name="id" value={m.id} /><input type="hidden" name="haciendaId" value={id} />
                      <Link href={`?editar=${m.id}#form`} className="btn btn-ghost btn-sm">Editar</Link>
                      <ConfirmButton formAction={deletePlantMovimiento} message="¿Eliminar este registro de plantas?"><Trash2 className="h-4 w-4" /></ConfirmButton>
                    </form>
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
