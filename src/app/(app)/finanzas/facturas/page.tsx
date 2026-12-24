import { requireUser } from "@/lib/auth";
import Link from "next/link";
import { and, between, desc, eq, sql } from "drizzle-orm";
import { FileText, Upload } from "lucide-react";
import { db, t } from "@/db";
import { addMonths, today } from "@/lib/dates";
import { fmtDate, fmtMoney } from "@/lib/format";
import { Badge, Card, Empty, FileLink, PageHeader, Stat } from "@/components/ui";
import { PeriodFilter, periodFromParams } from "@/components/period-filter";

export const metadata = { title: "Facturas SRI" };

export default async function FacturasPage({ searchParams }: { searchParams: Promise<{ desde?: string; hasta?: string; dir?: string }> }) {
  await requireUser();
  const sp = await searchParams;
  const { from, to } = periodFromParams(sp, addMonths(today(), -2));
  const where = and(between(t.facturas.issueDate, from, to), sp.dir ? eq(t.facturas.direction, sp.dir) : undefined);
  const [rows, [tot]] = await Promise.all([
    db.select().from(t.facturas).where(where).orderBy(desc(t.facturas.issueDate)).limit(1000),
    db.select({ sub: sql<number>`COALESCE(SUM(${t.facturas.subtotal}),0)`.mapWith(Number), iva: sql<number>`COALESCE(SUM(${t.facturas.iva}),0)`.mapWith(Number), total: sql<number>`COALESCE(SUM(${t.facturas.total}),0)`.mapWith(Number) }).from(t.facturas).where(where),
  ]);
  return (
    <>
      <PageHeader title="Facturas del SRI" subtitle="Comprobantes electrónicos importados (recibidos y emitidos)."
        actions={<Link href="/finanzas/importar" className="btn btn-primary"><Upload className="h-5 w-5" /> Importar</Link>} />
      <div className="mb-6"><PeriodFilter from={from} to={to} extra={
        <label><span className="label">Tipo</span><select name="dir" defaultValue={sp.dir ?? ""} className="input input-sm min-h-10"><option value="">Todas</option><option value="recibida">Recibidas (compras)</option><option value="emitida">Emitidas (ventas)</option></select></label>
      } /></div>
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Stat label="Subtotal sin IVA" value={fmtMoney(tot.sub)} icon={FileText} />
        <Stat label="IVA" value={fmtMoney(tot.iva)} tone="yellow" />
        <Stat label="Total" value={fmtMoney(tot.total)} tone="blue" />
      </div>
      <Card title={`${rows.length} comprobantes`}>
        {rows.length === 0 ? <Empty icon={FileText} title="No hay facturas en este periodo">Impórtalas desde <Link href="/finanzas/importar" className="font-semibold text-primary underline">Importar</Link>.</Empty> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Fecha</th><th>Emisor</th><th>Documento</th><th className="num">Subtotal</th><th className="num">IVA</th><th className="num">Total</th><th></th></tr></thead>
              <tbody>{rows.map((f) => (
                <tr key={f.id}>
                  <td className="whitespace-nowrap">{fmtDate(f.issueDate)}</td>
                  <td><p className="font-semibold">{f.issuerName}</p><p className="text-sm text-muted">RUC {f.issuerRuc}</p></td>
                  <td><p>{f.docType} {f.number}</p><Badge tone={f.direction === "emitida" ? "green" : "gray"}>{f.direction === "emitida" ? "Emitida" : "Recibida"}</Badge>{f.movimientoId && <span className="ml-1 text-xs text-muted">✓ en movimientos</span>}</td>
                  <td className="num">{fmtMoney(f.subtotal)}</td><td className="num">{fmtMoney(f.iva)}</td><td className="num font-bold">{fmtMoney(f.total)}</td>
                  <td><FileLink id={f.archivoId} label="XML" /></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
