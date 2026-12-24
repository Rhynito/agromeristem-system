import { requireUser } from "@/lib/auth";
import Link from "next/link";
import { asc, eq, sql } from "drizzle-orm";
import { Users, Search } from "lucide-react";
import { db, t } from "@/db";
import { fmtMoney } from "@/lib/format";
import { Badge, Card, Empty, PageHeader } from "@/components/ui";
import { ContactForm } from "@/components/contact-form";
import { saveCliente } from "./actions";

export const metadata = { title: "Clientes" };

export default async function ClientesPage({ searchParams }: { searchParams: Promise<{ editar?: string; q?: string }> }) {
  await requireUser();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().toLowerCase();
  const [rows, ingresos, especiales] = await Promise.all([
    db.select().from(t.clientes).orderBy(asc(t.clientes.name)),
    db.select({ id: t.movimientos.clienteId, total: sql<number>`SUM(${t.movimientos.amount})`.mapWith(Number) }).from(t.movimientos).where(eq(t.movimientos.type, "ingreso")).groupBy(t.movimientos.clienteId),
    db.select({ id: t.clientePrecios.clienteId, n: sql<number>`COUNT(*)`.mapWith(Number) }).from(t.clientePrecios).groupBy(t.clientePrecios.clienteId),
  ]);
  const list = rows.filter((c) => !q || c.name.toLowerCase().includes(q) || (c.ruc ?? "").includes(q));
  const e = rows.find((c) => c.id === Number(sp.editar));
  return (
    <>
      <PageHeader title="Clientes" subtitle="Personas o empresas que nos pagan (venta de plantas, trabajos de maquinaria…)." />
      <div className="grid gap-6 xl:grid-cols-3">
        <Card title={`${rows.length} clientes`} className="xl:col-span-2" action={
          <form className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" /><input name="q" defaultValue={sp.q} placeholder="Buscar…" className="input input-sm min-h-10 pl-9" /></form>
        }>
          {list.length === 0 ? <Empty icon={Users} title="No hay clientes" /> : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Nombre</th><th>RUC / cédula</th><th>Teléfono</th><th className="num">Total cobrado</th><th></th></tr></thead>
                <tbody>{list.map((c) => {
                  const n = especiales.find((x) => x.id === c.id)?.n ?? 0;
                  return (
                    <tr key={c.id} className={c.active ? "" : "opacity-50"}>
                      <td><p className="font-semibold">{c.name}</p>{n > 0 && <Badge tone="yellow">{n} precio(s) especial(es)</Badge>}</td>
                      <td>{c.ruc ?? "—"}</td><td>{c.phone ?? "—"}</td>
                      <td className="num">{fmtMoney(ingresos.find((x) => x.id === c.id)?.total ?? 0)}</td>
                      <td className="text-right"><Link href={`?editar=${c.id}`} className="btn btn-ghost btn-sm">Editar</Link></td>
                    </tr>
                  );
                })}</tbody>
              </table>
            </div>
          )}
        </Card>
        <Card title={e ? `Editar: ${e.name}` : "Nuevo cliente"}>
          <ContactForm action={saveCliente} c={e} kind="cliente" />
          <p className="mt-4 text-sm text-muted">Los precios especiales por cliente se ponen en <Link href="/maquinaria/tipos-trabajo" className="font-semibold text-primary underline">Trabajos y precios</Link>.</p>
        </Card>
      </div>
    </>
  );
}
