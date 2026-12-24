import { requireUser } from "@/lib/auth";
import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { Hammer, Pencil, Star, Truck } from "lucide-react";
import { db, t } from "@/db";
import { byId, listClientes, listProveedores } from "@/lib/queries/common";
import { fmtMoney, unitLabel } from "@/lib/format";
import { Badge, Card, Empty, Field, PageHeader, SWATCHES } from "@/components/ui";
import { ColorPicker, SubmitButton } from "@/components/client";
import { savePrecio, saveTipoTrabajo } from "../actions";

export const metadata = { title: "Trabajos y precios" };

export default async function TiposTrabajoPage({ searchParams }: { searchParams: Promise<{ tipo?: string; nuevo?: string }> }) {
  await requireUser();
  const sp = await searchParams;
  const tipos = await db.select().from(t.tiposTrabajo).orderBy(asc(t.tiposTrabajo.name));
  const sel = sp.nuevo ? undefined : tipos.find((x) => x.id === Number(sp.tipo)) ?? tipos[0];
  const [proveedores, clientes, pp, cp] = await Promise.all([
    listProveedores(), listClientes(),
    sel ? db.select().from(t.proveedorPrecios).where(eq(t.proveedorPrecios.tipoTrabajoId, sel.id)) : [],
    sel ? db.select().from(t.clientePrecios).where(eq(t.clientePrecios.tipoTrabajoId, sel.id)) : [],
  ]);
  const prov = byId(proveedores), cli = byId(clientes);
  const unit = sel ? unitLabel[sel.unit] ?? sel.unit : "";

  return (
    <>
      <PageHeader title="Trabajos y precios" subtitle="Tipos de trabajo de maquinaria, lo que cobra cada proveedor y precios especiales para clientes."
        actions={<Link href="?nuevo=1" className="btn btn-primary"><Hammer className="h-5 w-5" /> Nuevo tipo de trabajo</Link>} />
      <div className="grid gap-6 xl:grid-cols-3">
        <Card title="Tipos de trabajo">
          {tipos.length === 0 ? <Empty title="Aún no hay tipos de trabajo" /> : (
            <ul className="space-y-1">
              {tipos.map((x) => (
                <li key={x.id}>
                  <Link href={`?tipo=${x.id}`} className={`flex items-center gap-3 rounded-xl px-3 py-3 ${sel?.id === x.id ? "bg-primary-soft text-primary" : "hover:bg-surface-2"} ${x.active ? "" : "opacity-50"}`}>
                    <span className="dot" style={{ background: x.color }} />
                    <span className="flex-1 font-semibold">{x.name}</span>
                    <span className="text-sm tabular-nums text-muted">{fmtMoney(x.defaultPrice)}/{unitLabel[x.unit]}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="space-y-6 xl:col-span-2">
          <Card title={sel ? `Editar: ${sel.name}` : "Nuevo tipo de trabajo"} icon={Pencil}>
            <form action={saveTipoTrabajo} className="grid gap-4 sm:grid-cols-2" key={sel?.id ?? "n"}>
              {sel && <input type="hidden" name="id" value={sel.id} />}
              <Field label="Nombre *"><input className="input" name="name" defaultValue={sel?.name} required placeholder="Ej. Limpieza de canales" /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Se cobra por">
                  <select className="input" name="unit" defaultValue={sel?.unit ?? "hora"}>{Object.entries(unitLabel).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                </Field>
                <Field label="Precio normal ($)" hint="Al cliente"><input className="input" name="defaultPrice" inputMode="decimal" defaultValue={sel?.defaultPrice ?? ""} /></Field>
              </div>
              <div><span className="label">Color</span><ColorPicker name="color" defaultValue={sel?.color ?? "#1e88e5"} swatches={SWATCHES} /></div>
              {sel && <label className="flex items-center gap-3"><input type="checkbox" name="active" defaultChecked={sel.active} className="h-5 w-5 accent-[var(--primary)]" /> Activo</label>}
              <div className="sm:col-span-2"><SubmitButton>Guardar</SubmitButton></div>
            </form>
          </Card>

          {sel && (
            <div className="grid gap-6 lg:grid-cols-2">
              <Card title="Lo que cobra cada proveedor" subtitle={`Costo por ${unit}`} icon={Truck}>
                {pp.length === 0 ? <p className="mb-4 text-muted">Sin precios de proveedores.</p> : (
                  <ul className="mb-4 space-y-2">{pp.sort((a, b) => a.price - b.price).map((p, i) => (
                    <li key={p.id} className="flex items-center gap-2 rounded-xl bg-surface-2 px-3 py-2">
                      <span className="flex-1 font-medium">{prov.get(p.proveedorId)?.name ?? "—"}</span>
                      {i === 0 && pp.length > 1 && <Badge tone="green">Más barato</Badge>}
                      <span className="font-bold tabular-nums">{fmtMoney(p.price)}</span>
                    </li>
                  ))}</ul>
                )}
                <PriceForm tipoId={sel.id} kind="proveedor" parties={proveedores} />
              </Card>
              <Card title="Precios especiales por cliente" subtitle={`Normal: ${fmtMoney(sel.defaultPrice)} por ${unit}`} icon={Star}>
                {cp.length === 0 ? <p className="mb-4 text-muted">Todos los clientes pagan el precio normal.</p> : (
                  <ul className="mb-4 space-y-2">{cp.map((p) => (
                    <li key={p.id} className="flex items-center gap-2 rounded-xl bg-accent-soft px-3 py-2 text-accent-ink">
                      <span className="flex-1 font-medium">{cli.get(p.clienteId)?.name ?? "—"}</span>
                      <span className="font-bold tabular-nums">{fmtMoney(p.price)}</span>
                    </li>
                  ))}</ul>
                )}
                <PriceForm tipoId={sel.id} kind="cliente" parties={clientes} />
              </Card>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function PriceForm({ tipoId, kind, parties }: { tipoId: number; kind: "proveedor" | "cliente"; parties: { id: number; name: string }[] }) {
  return (
    <form action={savePrecio} className="space-y-3 border-t border-line pt-4">
      <input type="hidden" name="tipoTrabajoId" value={tipoId} />
      <input type="hidden" name="kind" value={kind} />
      <Field label={kind === "proveedor" ? "Proveedor" : "Cliente"}>
        <select className="input" name="partyId" required defaultValue=""><option value="" disabled>— Elegir —</option>{parties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
      </Field>
      <Field label="Precio ($)" hint="Déjalo vacío y guarda para quitar el precio."><input className="input" name="price" inputMode="decimal" /></Field>
      <SubmitButton className="btn btn-secondary">Guardar precio</SubmitButton>
    </form>
  );
}
