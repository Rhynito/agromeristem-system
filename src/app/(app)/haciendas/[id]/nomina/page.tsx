import { requireUser } from "@/lib/auth";
import Link from "next/link";
import { Wallet } from "lucide-react";
import { getHacienda } from "@/lib/queries/common";
import { payrollForWeek } from "@/lib/queries/haciendas";
import { addDays } from "@/lib/dates";
import { fmtDate, fmtMoney, fmtNum } from "@/lib/format";
import { Badge, Card, Empty, Field, FileLink, Stat } from "@/components/ui";
import { SubmitButton } from "@/components/client";
import { WeekNav, weekFromParam } from "@/components/week-nav";
import { NominaPdf } from "@/components/reports";
import { saveNomina } from "../../actions";

export default async function NominaPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ semana?: string }> }) {
  await requireUser();
  const id = Number((await params).id);
  const week = weekFromParam((await searchParams).semana);
  const [h, p] = await Promise.all([getHacienda(id), payrollForWeek(id, week)]);
  const weekLabel = `${fmtDate(week)} al ${fmtDate(addDays(week, 6))}`;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Total de la semana" value={fmtMoney(p.total)} icon={Wallet} />
        <Stat label="Pagado" value={fmtMoney(p.paid)} tone="green" />
        <Stat label="Falta pagar" value={fmtMoney(p.total - p.paid)} tone={p.total - p.paid > 0 ? "orange" : "gray"} />
      </div>
      <Card
        title="Nómina semanal"
        subtitle="Se calcula sola con la asistencia. Puedes sumar extras o restar descuentos y marcar quién ya cobró."
        action={<div className="flex flex-wrap gap-2"><WeekNav week={week} />
          {p.lines.length > 0 && <NominaPdf data={{
            hacienda: h!.name, weekLabel, file: `nomina-${h!.name}-${week}.pdf`,
            lines: p.lines.map((l) => ({ name: l.trabajador.name, labores: l.labores.map((x) => x.name).join(", "), days: l.days, hours: l.hours, base: l.base, extra: l.extra, discount: l.discount, total: l.total, paid: !!l.pago?.paid })),
          }} />}</div>}
      >
        {p.lines.length === 0 ? (
          <Empty icon={Wallet} title="No hay asistencia registrada en esta semana">
            Primero llena la <Link href={`/haciendas/${id}/asistencia?semana=${week}`} className="font-semibold text-primary underline">asistencia</Link>.
          </Empty>
        ) : (
          <form action={saveNomina} encType="multipart/form-data" key={week}>
            <input type="hidden" name="haciendaId" value={id} />
            <input type="hidden" name="week" value={week} />
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Trabajador</th><th className="num">Días / horas</th><th className="num">Base</th><th>Extra (+)</th><th>Descuento (−)</th><th className="num">Total</th><th className="text-center">¿Pagado?</th></tr></thead>
                <tbody>
                  {p.lines.map((l) => (
                    <tr key={l.trabajador.id}>
                      <td><p className="font-semibold">{l.trabajador.name}</p><div className="mt-1 flex flex-wrap gap-1">{l.labores.map((x) => <Badge key={x.id} color={x.color}>{x.name}</Badge>)}</div>{l.pago?.archivoId ? <FileLink id={l.pago.archivoId} label="comprobante" /> : null}</td>
                      <td className="num">{l.days > 0 && `${fmtNum(l.days)} d`}{l.days > 0 && l.hours > 0 && " · "}{l.hours > 0 && `${fmtNum(l.hours)} h`}</td>
                      <td className="num">{fmtMoney(l.base)}</td>
                      <td><input className="input input-sm w-20" name={`extra_${l.trabajador.id}`} inputMode="decimal" defaultValue={l.extra || ""} placeholder="0" /></td>
                      <td><input className="input input-sm w-20" name={`discount_${l.trabajador.id}`} inputMode="decimal" defaultValue={l.discount || ""} placeholder="0" /></td>
                      <td className="num text-lg font-bold">{fmtMoney(l.total)}</td>
                      <td className="text-center">
                        <input type="checkbox" name={`paid_${l.trabajador.id}`} defaultChecked={!!l.pago?.paid} className="h-6 w-6 accent-[var(--primary)]" aria-label={`Pagado ${l.trabajador.name}`} />
                        {l.pago?.paid && <p className="text-xs text-muted">{fmtDate(l.pago.paidAt)}</p>}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot><tr><td colSpan={5}>Total</td><td className="num text-lg">{fmtMoney(p.total)}</td><td /></tr></tfoot>
              </table>
            </div>
            <div className="mt-5 grid gap-4 rounded-xl bg-surface-2 p-4 sm:grid-cols-3">
              <Field label="Fecha de pago"><input type="date" className="input" name="paidAt" defaultValue={addDays(week, 5)} /></Field>
              <Field label="Forma de pago">
                <select className="input" name="method" defaultValue="Efectivo"><option>Efectivo</option><option>Transferencia</option><option>Cheque</option></select>
              </Field>
              <Field label="Comprobante (opcional)" hint="Foto, PDF o Excel del pago."><input type="file" name="comprobante" className="input" accept="image/*,application/pdf,.xlsx,.xls,.csv" /></Field>
              <label className="flex items-center gap-3 text-base sm:col-span-3">
                <input type="checkbox" name="toFinance" defaultChecked className="h-5 w-5 accent-[var(--primary)]" />
                Registrar lo pagado como gasto en Finanzas (categoría “Nómina”)
              </label>
            </div>
            <div className="mt-5"><SubmitButton className="btn btn-primary text-lg">Guardar nómina</SubmitButton></div>
          </form>
        )}
      </Card>
    </div>
  );
}
