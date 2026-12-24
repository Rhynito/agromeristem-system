import { requireUser } from "@/lib/auth";
import Link from "next/link";
import { asc, eq, sql } from "drizzle-orm";
import { Truck, Search } from "lucide-react";
import { db, t } from "@/db";
import { fmtMoney } from "@/lib/format";
import { Badge, Card, Empty, PageHeader } from "@/components/ui";
import { ContactForm, categoryLabel } from "@/components/contact-form";
import { saveProveedor } from "../clientes/actions";

export const metadata = { title: "Proveedores" };

export default async function ProveedoresPage({ searchParams }: { searchParams: Promise<{ editar?: string; q?: string }> }) {
  await requireUser();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().toLowerCase();
  const [rows, gastos] = await Promise.all([
    db.select().from(t.proveedores).orderBy(asc(t.proveedores.name)),
    db.select({ id: t.movimientos.proveedorId, total: sql<number>`SUM(${t.movimientos.amount})`.mapWith(Number) }).from(t.movimientos).where(eq(t.movimientos.type, "egreso")).groupBy(t.movimientos.proveedorId),
  ]);
  const list = rows.filter((c) => !q || c.name.toLowerCase().includes(q) || (c.ruc ?? "").includes(q));
  const e = rows.find((c) => c.id === Number(sp.editar));
  return (
    <>
      <PageHeader title="Proveedores" subtitle="A quién le compramos o alquilamos. Los que llegan por facturas del SRI se crean solos." />
      <div className="grid gap-6 xl:grid-cols-3">
        <Card title={`${rows.length} proveedores`} className="xl:col-span-2" action={
          <form className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" /><input name="q" defaultValue={sp.q} placeholder="Buscar…" className="input input-sm min-h-10 pl-9" /></form>
        }>
          {list.length === 0 ? <Empty icon={Truck} title="No hay proveedores" /> : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Nombre</th><th>Tipo</th><th>RUC</th><th>Teléfono</th><th className="num">Total pagado</th><th></th></tr></thead>
                <tbody>{list.map((c) => (
                  <tr key={c.id} className={c.active ? "" : "opacity-50"}>
                    <td className="font-semibold">{c.name}</td>
                    <td><Badge tone={c.category === "maquinaria" ? "yellow" : "gray"}>{categoryLabel(c.category)}</Badge></td>
                    <td>{c.ruc ?? "—"}</td><td>{c.phone ?? "—"}</td>
                    <td className="num">{fmtMoney(gastos.find((x) => x.id === c.id)?.total ?? 0)}</td>
                    <td className="text-right"><Link href={`?editar=${c.id}`} className="btn btn-ghost btn-sm">Editar</Link></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </Card>
        <Card title={e ? `Editar: ${e.name}` : "Nuevo proveedor"}>
          <ContactForm action={saveProveedor} c={e} kind="proveedor" />
        </Card>
      </div>
    </>
  );
}
