import { requireUser } from "@/lib/auth";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { ClipboardList, Trash2 } from "lucide-react";
import { db, t } from "@/db";
import { byId, listClientes, listMaquinas, listTiposTrabajo } from "@/lib/queries/common";
import { today } from "@/lib/dates";
import { fmtDate, fmtMoney, fmtNum, unitLabel } from "@/lib/format";
import { Badge, Card, Empty, PageHeader, Stat, type Tone } from "@/components/ui";
import { ConfirmButton } from "@/components/client";
import { deleteOrden, setOrdenStatus } from "../actions";
import { OrderForm } from "./order-form";

export const metadata = { title: "Órdenes de trabajo" };

const STATUS: { key: string; label: string; tone: Tone }[] = [
  { key: "pendiente", label: "Pendiente", tone: "gray" },
  { key: "en_proceso", label: "En proceso", tone: "blue" },
  { key: "terminada", label: "Terminada (por cobrar)", tone: "yellow" },
  { key: "cobrada", label: "Cobrada", tone: "green" },
];

export default async function OrdenesPage({ searchParams }: { searchParams: Promise<{ estado?: string; editar?: string }> }) {
  await requireUser();
  const sp = await searchParams;
  const [ordenes, clientes, tipos, maquinas, special] = await Promise.all([
    db.select().from(t.ordenesTrabajo).where(sp.estado ? eq(t.ordenesTrabajo.status, sp.estado) : undefined).orderBy(desc(t.ordenesTrabajo.date), desc(t.ordenesTrabajo.id)).limit(300),
    listClientes(), listTiposTrabajo(), listMaquinas(), db.select().from(t.clientePrecios),
  ]);
  const all = sp.estado ? await db.select().from(t.ordenesTrabajo) : ordenes;
  const cli = byId(clientes), tip = byId(tipos), maq = byId(maquinas);
  const editing = ordenes.find((o) => o.id === Number(sp.editar));
  const totalBy = (s: string) => all.filter((o) => o.status === s).reduce((a, o) => a + o.total, 0);

  return (
    <>
      <PageHeader title="Órdenes de trabajo" subtitle="Trabajos de maquinaria para clientes. El precio se pone solo (normal o especial del cliente)." />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Stat label="Pendientes y en proceso" value={fmtMoney(totalBy("pendiente") + totalBy("en_proceso"))} tone="blue" icon={ClipboardList} />
        <Stat label="Terminadas por cobrar" value={fmtMoney(totalBy("terminada"))} tone="yellow" />
        <Stat label="Cobradas" value={fmtMoney(totalBy("cobrada"))} tone="green" />
      </div>
      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2" title="Órdenes" action={
          <div className="flex flex-wrap gap-1">
            <Link href="?" className={`btn btn-sm ${!sp.estado ? "btn-primary" : "btn-secondary"}`}>Todas</Link>
            {STATUS.map((s) => <Link key={s.key} href={`?estado=${s.key}`} className={`btn btn-sm ${sp.estado === s.key ? "btn-primary" : "btn-secondary"}`}>{s.label.split(" (")[0]}</Link>)}
          </div>
        }>
          {ordenes.length === 0 ? <Empty icon={ClipboardList} title="No hay órdenes" /> : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>#</th><th>Fecha</th><th>Cliente / trabajo</th><th className="num">Cantidad</th><th className="num">Total</th><th>Estado</th><th></th></tr></thead>
                <tbody>{ordenes.map((o) => {
                  const tp = tip.get(o.tipoTrabajoId);
                  return (
                    <tr key={o.id}>
                      <td className="text-muted">{o.id}</td>
                      <td className="whitespace-nowrap">{fmtDate(o.date)}{o.dueDate && <p className="text-xs text-muted">hasta {fmtDate(o.dueDate)}</p>}</td>
                      <td><p className="font-semibold">{cli.get(o.clienteId)?.name ?? "—"}</p><p className="text-sm text-muted">{tp?.name}{o.maquinaId ? ` · ${maq.get(o.maquinaId)?.name ?? ""}` : ""}{o.place ? ` · ${o.place}` : ""}</p></td>
                      <td className="num">{fmtNum(o.quantity)} {tp ? unitLabel[tp.unit] : ""}<p className="text-xs text-muted">{fmtMoney(o.unitPrice)} c/u {o.specialPrice && "⭐"}</p></td>
                      <td className="num font-bold">{fmtMoney(o.total)}</td>
                      <td>
                        <form action={setOrdenStatus} className="flex items-center gap-1">
                          <input type="hidden" name="id" value={o.id} />
                          <select name="status" defaultValue={o.status} className="input input-sm" aria-label="Estado">
                            {STATUS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                          </select>
                          <button className="btn btn-secondary btn-sm">OK</button>
                        </form>
                        <div className="mt-1"><Badge tone={STATUS.find((s) => s.key === o.status)?.tone}>{STATUS.find((s) => s.key === o.status)?.label}</Badge></div>
                      </td>
                      <td className="whitespace-nowrap text-right">
                        <form className="inline-flex gap-1">
                          <input type="hidden" name="id" value={o.id} />
                          <Link href={`?editar=${o.id}`} className="btn btn-ghost btn-sm">Editar</Link>
                          <ConfirmButton formAction={deleteOrden} message="¿Eliminar esta orden?"><Trash2 className="h-4 w-4" /></ConfirmButton>
                        </form>
                      </td>
                    </tr>
                  );
                })}</tbody>
              </table>
            </div>
          )}
        </Card>
        <Card title={editing ? `Editar orden #${editing.id}` : "Nueva orden"}>
          {(clientes.length === 0 || tipos.length === 0) && (
            <p className="mb-4 rounded-xl bg-accent-soft p-3 text-accent-ink">Necesitas al menos un <Link href="/clientes" className="font-semibold underline">cliente</Link> y un <Link href="/maquinaria/tipos-trabajo" className="font-semibold underline">tipo de trabajo</Link>.</p>
          )}
          <OrderForm o={editing} today={today()} clientes={clientes} maquinas={maquinas}
            tipos={tipos.map((x) => ({ id: x.id, name: x.name, unit: x.unit, defaultPrice: x.defaultPrice }))}
            special={Object.fromEntries(special.map((s) => [`${s.clienteId}_${s.tipoTrabajoId}`, s.price]))} />
        </Card>
      </div>
    </>
  );
}
