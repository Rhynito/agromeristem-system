import { requireUser } from "@/lib/auth";
import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { UserPlus, Users, Pencil } from "lucide-react";
import { db, t } from "@/db";
import { listLabores, byId } from "@/lib/queries/common";
import { fmtMoney, payTypeLabel } from "@/lib/format";
import { Badge, Card, Empty, Field } from "@/components/ui";
import { SubmitButton } from "@/components/client";
import { saveTrabajador } from "../../actions";

export default async function PersonalPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ editar?: string; inactivos?: string }> }) {
  await requireUser();
  const id = Number((await params).id);
  const sp = await searchParams;
  const [workers, labores] = await Promise.all([
    db.select().from(t.trabajadores).where(eq(t.trabajadores.haciendaId, id)).orderBy(asc(t.trabajadores.name)),
    listLabores(),
  ]);
  const lab = byId(labores);
  const editing = workers.find((w) => w.id === Number(sp.editar));
  const shown = workers.filter((w) => w.active || sp.inactivos);
  const inactive = workers.filter((w) => !w.active).length;

  return (
    <div className="grid gap-6 xl:grid-cols-3">
      <Card title="Personal de la hacienda" subtitle={`${workers.filter((w) => w.active).length} personas activas`} className="xl:col-span-2"
        action={inactive > 0 ? <Link href={sp.inactivos ? "?" : "?inactivos=1"} className="btn btn-secondary btn-sm">{sp.inactivos ? "Ocultar inactivos" : `Ver inactivos (${inactive})`}</Link> : undefined}>
        {shown.length === 0 ? <Empty icon={Users} title="Aún no hay personal">Agrega a la primera persona con el formulario.</Empty> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Nombre</th><th>Labor habitual</th><th className="num">Pago</th><th>Teléfono</th><th></th></tr></thead>
              <tbody>
                {shown.map((w) => {
                  const l = w.defaultLaborId ? lab.get(w.defaultLaborId) : undefined;
                  const rate = w.customRate ?? l?.rate;
                  return (
                    <tr key={w.id} className={w.active ? "" : "opacity-60"}>
                      <td><p className="font-semibold">{w.name}</p>{w.cedula && <p className="text-sm text-muted">C.I. {w.cedula}</p>}{!w.active && <Badge>Inactivo</Badge>}</td>
                      <td>{l ? <Badge color={l.color}>{l.name}</Badge> : <span className="text-muted">—</span>}</td>
                      <td className="num">{rate != null ? <>{fmtMoney(rate)} <span className="text-sm text-muted">{l ? payTypeLabel(l.payType) : ""}</span></> : "—"}{w.customRate != null && <p className="text-xs text-warning">pago especial</p>}</td>
                      <td>{w.phone ?? "—"}</td>
                      <td className="text-right"><Link href={`?editar=${w.id}#form`} className="btn btn-ghost btn-sm"><Pencil className="h-4 w-4" /> Editar</Link></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div id="form">
        <Card title={editing ? `Editar: ${editing.name}` : "Agregar persona"} icon={UserPlus}>
          {labores.length === 0 && <p className="mb-4 rounded-xl bg-accent-soft p-3 text-accent-ink">Primero crea las labores en <Link className="font-semibold underline" href="/ajustes/labores">Ajustes › Labores y pagos</Link>.</p>}
          <form action={saveTrabajador} className="space-y-4" key={editing?.id ?? "new"}>
            <input type="hidden" name="haciendaId" value={id} />
            {editing && <input type="hidden" name="id" value={editing.id} />}
            <Field label="Nombre completo *"><input className="input" name="name" defaultValue={editing?.name} required /></Field>
            <Field label="Cédula"><input className="input" name="cedula" inputMode="numeric" defaultValue={editing?.cedula ?? ""} /></Field>
            <Field label="Teléfono"><input className="input" name="phone" inputMode="tel" defaultValue={editing?.phone ?? ""} /></Field>
            <Field label="Labor habitual">
              <select className="input" name="defaultLaborId" defaultValue={editing?.defaultLaborId ?? ""}>
                <option value="">— Elegir —</option>
                {labores.map((l) => <option key={l.id} value={l.id}>{l.name} ({fmtMoney(l.rate)} {payTypeLabel(l.payType)})</option>)}
              </select>
            </Field>
            <Field label="Pago especial (opcional)" hint="Solo si a esta persona se le paga distinto en su labor habitual.">
              <input className="input" name="customRate" inputMode="decimal" placeholder="Ej. 18.50" defaultValue={editing?.customRate ?? ""} />
            </Field>
            <Field label="Notas"><textarea className="input min-h-16" name="notes" defaultValue={editing?.notes ?? ""} /></Field>
            {editing && (
              <label className="flex items-center gap-3 text-base"><input type="checkbox" name="active" defaultChecked={editing.active} className="h-5 w-5 accent-[var(--primary)]" /> Persona activa</label>
            )}
            <div className="flex gap-2">
              <SubmitButton>{editing ? "Guardar cambios" : "Agregar"}</SubmitButton>
              {editing && <Link href="?" className="btn btn-secondary">Cancelar</Link>}
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
