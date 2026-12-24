import { requireUser } from "@/lib/auth";
import Link from "next/link";
import { Tags, Pencil } from "lucide-react";
import { listLabores } from "@/lib/queries/common";
import { fmtMoney, fmtNum, payTypeLabel } from "@/lib/format";
import { Badge, Card, Empty, Field, PageHeader, SWATCHES } from "@/components/ui";
import { ColorPicker, SubmitButton } from "@/components/client";
import { saveLabor } from "../actions";

export const metadata = { title: "Labores y pagos" };

export default async function LaboresPage({ searchParams }: { searchParams: Promise<{ editar?: string }> }) {
  await requireUser();
  const sp = await searchParams;
  const labores = await listLabores(false);
  const e = labores.find((l) => l.id === Number(sp.editar));
  return (
    <>
      <PageHeader title="Labores y pagos" subtitle="La lista de trabajos que hace el personal (llenador de fundas, parafinero…), con su color y cuánto se paga." />
      <div className="grid gap-6 xl:grid-cols-3">
        <Card title="Lista de labores" className="xl:col-span-2">
          {labores.length === 0 ? <Empty icon={Tags} title="Aún no hay labores" /> : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Labor</th><th>Se paga</th><th className="num">Valor</th><th className="num">Cantidad normal</th><th></th></tr></thead>
                <tbody>{labores.map((l) => (
                  <tr key={l.id} className={l.active ? "" : "opacity-50"}>
                    <td><Badge color={l.color}>{l.name}</Badge>{!l.active && <span className="ml-2 text-sm text-muted">(inactiva)</span>}</td>
                    <td>{payTypeLabel(l.payType)}</td>
                    <td className="num font-semibold">{fmtMoney(l.rate)}</td>
                    <td className="num">{fmtNum(l.defaultQty)} {l.payType === "hora" ? "horas" : "día"}</td>
                    <td className="text-right"><Link href={`?editar=${l.id}`} className="btn btn-ghost btn-sm"><Pencil className="h-4 w-4" /> Editar</Link></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </Card>
        <Card title={e ? `Editar: ${e.name}` : "Nueva labor"}>
          <form action={saveLabor} className="space-y-4" key={e?.id ?? "new"}>
            {e && <input type="hidden" name="id" value={e.id} />}
            <Field label="Nombre *"><input className="input" name="name" defaultValue={e?.name} required placeholder="Ej. Llenador de fundas" /></Field>
            <fieldset>
              <legend className="label">¿Cómo se paga?</legend>
              <div className="grid grid-cols-2 gap-2">
                {[["dia", "Por día"], ["hora", "Por hora"]].map(([v, l]) => (
                  <label key={v} className="flex cursor-pointer items-center gap-2 rounded-xl border border-line px-3 py-2.5 has-[:checked]:border-primary has-[:checked]:bg-primary-soft">
                    <input type="radio" name="payType" value={v} defaultChecked={(e?.payType ?? "dia") === v} className="h-5 w-5 accent-[var(--primary)]" /> {l}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Valor ($) *"><input className="input" name="rate" inputMode="decimal" defaultValue={e?.rate ?? ""} required /></Field>
              <Field label="Cantidad normal" hint="1 día u 8 horas"><input className="input" name="defaultQty" inputMode="decimal" defaultValue={e?.defaultQty ?? ""} placeholder="1" /></Field>
            </div>
            <div><span className="label">Color</span><ColorPicker name="color" defaultValue={e?.color ?? SWATCHES[0]} swatches={SWATCHES} /></div>
            <Field label="Orden en la lista"><input className="input" name="sortOrder" inputMode="numeric" defaultValue={e?.sortOrder ?? 0} /></Field>
            {e && <label className="flex items-center gap-3"><input type="checkbox" name="active" defaultChecked={e.active} className="h-5 w-5 accent-[var(--primary)]" /> Activa</label>}
            <div className="flex gap-2"><SubmitButton>{e ? "Guardar" : "Crear labor"}</SubmitButton>{e && <Link href="?" className="btn btn-secondary">Cancelar</Link>}</div>
          </form>
        </Card>
      </div>
    </>
  );
}
