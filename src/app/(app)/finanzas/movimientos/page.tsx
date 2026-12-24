import { requireUser } from "@/lib/auth";
import Link from "next/link";
import { and, between, desc, eq, like, or, sql, type SQL } from "drizzle-orm";
import { ArrowLeftRight, Trash2 } from "lucide-react";
import { db, t } from "@/db";
import { byId, listCategorias, listClientes, listHaciendas, listProveedores } from "@/lib/queries/common";
import { addMonths, today } from "@/lib/dates";
import { fmtDate, fmtMoney } from "@/lib/format";
import { Badge, Card, Empty, Field, FileLink, PageHeader } from "@/components/ui";
import { AutoSubmitSelect, ConfirmButton, SubmitButton, TypeSwitch } from "@/components/client";
import { PeriodFilter, periodFromParams } from "@/components/period-filter";
import { deleteMovimiento, saveMovimiento, setMovimientoCategoria } from "../actions";

export const metadata = { title: "Movimientos" };

const SOURCES: Record<string, string> = { manual: "Manual", banco: "Banco", sri: "SRI", nomina: "Nómina", orden: "Orden" };

type SP = { desde?: string; hasta?: string; tipo?: string; cat?: string; q?: string; origen?: string; editar?: string; nuevo?: string };

export default async function MovimientosPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requireUser();
  const sp = await searchParams;
  const { from, to } = periodFromParams(sp, addMonths(today(), -2));
  const where: SQL[] = [between(t.movimientos.date, from, to)];
  if (sp.tipo === "ingreso" || sp.tipo === "egreso") where.push(eq(t.movimientos.type, sp.tipo));
  if (sp.cat === "none") where.push(sql`${t.movimientos.categoriaId} IS NULL`);
  else if (sp.cat) where.push(eq(t.movimientos.categoriaId, Number(sp.cat)));
  if (sp.origen) where.push(eq(t.movimientos.source, sp.origen));
  if (sp.q) where.push(or(like(t.movimientos.description, `%${sp.q}%`), like(t.movimientos.reference, `%${sp.q}%`))!);

  const [rows, cats, clientes, proveedores, haciendas] = await Promise.all([
    db.select().from(t.movimientos).where(and(...where)).orderBy(desc(t.movimientos.date), desc(t.movimientos.id)).limit(500),
    listCategorias(), listClientes(), listProveedores(), listHaciendas(),
  ]);
  const cat = byId(cats), cli = byId(clientes), prov = byId(proveedores);
  const sumIn = rows.filter((r) => r.type === "ingreso").reduce((a, r) => a + r.amount, 0);
  const sumOut = rows.filter((r) => r.type === "egreso").reduce((a, r) => a + r.amount, 0);
  const editing = sp.editar ? (await db.select().from(t.movimientos).where(eq(t.movimientos.id, Number(sp.editar))))[0] : undefined;
  const qs = new URLSearchParams(Object.entries(sp).filter(([k, v]) => v && k !== "editar" && k !== "nuevo") as [string, string][]).toString();
  const back = `/finanzas/movimientos${qs ? `?${qs}` : ""}`;
  const defType = editing?.type ?? (sp.nuevo === "ingreso" ? "ingreso" : "egreso");

  return (
    <>
      <PageHeader title="Movimientos" subtitle="Todo el dinero que entra y sale. Puedes filtrarlos y ponerles categoría." />
      <Card className="mb-6">
        <PeriodFilter from={from} to={to} extra={<>
          <label><span className="label">Tipo</span><select name="tipo" defaultValue={sp.tipo ?? ""} className="input input-sm min-h-10"><option value="">Todos</option><option value="ingreso">Ingresos</option><option value="egreso">Gastos</option></select></label>
          <label><span className="label">Categoría</span><select name="cat" defaultValue={sp.cat ?? ""} className="input input-sm min-h-10"><option value="">Todas</option><option value="none">Sin categoría</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label><span className="label">Origen</span><select name="origen" defaultValue={sp.origen ?? ""} className="input input-sm min-h-10"><option value="">Todos</option>{Object.entries(SOURCES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label><span className="label">Buscar</span><input name="q" defaultValue={sp.q} className="input input-sm min-h-10" placeholder="Descripción…" /></label>
        </>} />
      </Card>
      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2" title={`${rows.length} movimientos`} subtitle={<>Ingresos <b className="text-primary">{fmtMoney(sumIn)}</b> · Gastos <b className="text-danger">{fmtMoney(sumOut)}</b> · Resultado <b>{fmtMoney(sumIn - sumOut)}</b></>}>
          {rows.length === 0 ? <Empty icon={ArrowLeftRight} title="No hay movimientos con estos filtros" /> : (
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Fecha</th><th>Descripción</th><th>Categoría</th><th className="num">Monto</th><th></th></tr></thead>
                <tbody>{rows.map((m) => (
                  <tr key={m.id}>
                    <td className="whitespace-nowrap">{fmtDate(m.date)}</td>
                    <td>
                      <p className="font-medium">{m.description}</p>
                      <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
                        <Badge tone={m.source === "manual" ? "gray" : "blue"}>{SOURCES[m.source] ?? m.source}</Badge>
                        {m.clienteId && cli.get(m.clienteId)?.name}{m.proveedorId && prov.get(m.proveedorId)?.name}
                        <FileLink id={m.archivoId} label="archivo" />
                      </p>
                    </td>
                    <td>
                      <form action={setMovimientoCategoria}>
                        <input type="hidden" name="id" value={m.id} />
                        <AutoSubmitSelect name="categoriaId" defaultValue={m.categoriaId ?? ""} label="Categoría">
                          <option value="">Sin categoría</option>
                          {cats.filter((c) => c.type === m.type).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </AutoSubmitSelect>
                      </form>
                      {m.categoriaId && <span className="mt-1 block h-1 w-10 rounded-full" style={{ background: cat.get(m.categoriaId)?.color }} />}
                    </td>
                    <td className={`num text-lg font-bold ${m.type === "ingreso" ? "text-primary" : "text-danger"}`}>{m.type === "ingreso" ? "+" : "−"}{fmtMoney(m.amount)}</td>
                    <td className="whitespace-nowrap text-right">
                      <form className="inline-flex gap-1">
                        <input type="hidden" name="id" value={m.id} /><input type="hidden" name="back" value={back} />
                        <Link href={`${back}${qs ? "&" : "?"}editar=${m.id}#form`} className="btn btn-ghost btn-sm">Editar</Link>
                        <ConfirmButton formAction={deleteMovimiento} message="¿Eliminar este movimiento?"><Trash2 className="h-4 w-4" /></ConfirmButton>
                      </form>
                    </td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </Card>
        <div id="form">
          <Card title={editing ? "Editar movimiento" : "Registrar movimiento"}>
            <form action={saveMovimiento} encType="multipart/form-data" className="space-y-4" key={`${editing?.id ?? "n"}-${defType}`}>
              {editing && <input type="hidden" name="id" value={editing.id} />}
              <input type="hidden" name="back" value={back} />
              <TypeSwitch defaultType={defType}
                ingreso={<Field label="Cliente"><select className="input" name="clienteId" defaultValue={editing?.clienteId ?? ""}><option value="">—</option>{clientes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>}
                egreso={<Field label="Proveedor"><select className="input" name="proveedorId" defaultValue={editing?.proveedorId ?? ""}><option value="">—</option>{proveedores.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>}
              />
              <div className="grid grid-cols-2 gap-3">
                <Field label="Fecha *"><input type="date" className="input" name="date" defaultValue={editing?.date ?? today()} required /></Field>
                <Field label="Monto ($) *"><input className="input text-lg" name="amount" inputMode="decimal" defaultValue={editing?.amount ?? ""} required /></Field>
              </div>
              <Field label="Descripción *"><input className="input" name="description" defaultValue={editing?.description ?? ""} required placeholder="Ej. Compra de fundas" /></Field>
              <Field label="Categoría"><select className="input" name="categoriaId" defaultValue={editing?.categoriaId ?? ""}><option value="">—</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.type === "ingreso" ? "↑" : "↓"} {c.name}</option>)}</select></Field>
              <Field label="Hacienda (opcional)"><select className="input" name="haciendaId" defaultValue={editing?.haciendaId ?? ""}><option value="">—</option>{haciendas.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
              <Field label="Factura o comprobante"><input type="file" name="archivo" className="input" accept="image/*,application/pdf,.xml" /></Field>
              <div className="flex gap-2"><SubmitButton>{editing ? "Guardar" : "Registrar"}</SubmitButton>{editing && <Link href={back} className="btn btn-secondary">Cancelar</Link>}</div>
            </form>
          </Card>
        </div>
      </div>
    </>
  );
}
