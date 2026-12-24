import { requireUser } from "@/lib/auth";
import Link from "next/link";
import { and, between, sql } from "drizzle-orm";
import { Tractor, Plus, Clock, Fuel } from "lucide-react";
import { db, t } from "@/db";
import { byId, listMaquinas, listProveedores } from "@/lib/queries/common";
import { addDays, today, weekStart } from "@/lib/dates";
import { fmtMoney, fmtNum } from "@/lib/format";
import { Badge, Card, Empty, PageHeader } from "@/components/ui";
import { MaquinaForm } from "./maquina-form";

export const metadata = { title: "Maquinaria" };

export default async function MaquinariaPage() {
  await requireUser();
  const ws = weekStart(today());
  const [maquinas, proveedores, stats] = await Promise.all([
    listMaquinas(),
    listProveedores(),
    db.select({
      id: t.maquinaRegistros.maquinaId,
      hours: sql<number>`SUM(${t.maquinaRegistros.hours})`.mapWith(Number),
      gastos: sql<number>`SUM(${t.maquinaRegistros.fuel} + ${t.maquinaRegistros.food} + ${t.maquinaRegistros.extra})`.mapWith(Number),
    }).from(t.maquinaRegistros).where(and(between(t.maquinaRegistros.date, ws, addDays(ws, 6)))).groupBy(t.maquinaRegistros.maquinaId),
  ]);
  const prov = byId(proveedores);
  return (
    <>
      <PageHeader title="Maquinaria" subtitle="Cada máquina tiene su hoja semanal: horas, gasolina, comida del operador y pagos adicionales."
        actions={<Link href="#nueva" className="btn btn-primary"><Plus className="h-5 w-5" /> Nueva máquina</Link>} />
      {maquinas.length === 0 ? <Empty icon={Tractor} title="Todavía no hay máquinas">Agrega la excavadora propia o las alquiladas abajo.</Empty> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {maquinas.map((m) => {
            const s = stats.find((x) => x.id === m.id);
            return (
              <Link key={m.id} href={`/maquinaria/${m.id}`} className="card block transition-colors hover:border-primary/50">
                <div className="flex items-start gap-3">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl" style={{ background: `color-mix(in srgb, ${m.color} 25%, transparent)`, color: m.color }}><Tractor className="h-7 w-7" /></span>
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-xl font-bold text-ink">{m.name}</h2>
                    <p className="text-sm text-muted">{m.kind}{m.brandModel ? ` · ${m.brandModel}` : ""}</p>
                  </div>
                  <Badge tone={m.ownership === "propia" ? "green" : "yellow"}>{m.ownership === "propia" ? "Propia" : "Alquilada"}</Badge>
                </div>
                {m.ownership === "alquilada" && m.proveedorId && <p className="mt-2 text-sm text-muted">Proveedor: {prov.get(m.proveedorId)?.name}</p>}
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-surface-2 p-3"><p className="flex items-center gap-1 text-sm text-muted"><Clock className="h-4 w-4" /> Horas esta semana</p><p className="text-xl font-bold tabular-nums">{fmtNum(s?.hours ?? 0)}</p></div>
                  <div className="rounded-xl bg-surface-2 p-3"><p className="flex items-center gap-1 text-sm text-muted"><Fuel className="h-4 w-4" /> Gastos semana</p><p className="text-xl font-bold tabular-nums">{fmtMoney(s?.gastos ?? 0)}</p></div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
      <div id="nueva" className="mt-8"><Card title="Agregar máquina"><MaquinaForm proveedores={proveedores.filter((p) => p.category === "maquinaria").concat(proveedores.filter((p) => p.category !== "maquinaria"))} /></Card></div>
    </>
  );
}
