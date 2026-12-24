import { requireUser } from "@/lib/auth";
import { notFound } from "next/navigation";
import { and, asc, between, eq, sql } from "drizzle-orm";
import { Clock, Fuel, Utensils, Receipt, Settings2, Tractor } from "lucide-react";
import { db, t } from "@/db";
import { byId, listClientes, listProveedores, listTiposTrabajo } from "@/lib/queries/common";
import { addDays, monthEnd, monthStart, weekDays } from "@/lib/dates";
import { DIAS_CORTOS, MESES, fmtDate, fmtMoney, fmtNum } from "@/lib/format";
import { Badge, Card, PageHeader, Stat } from "@/components/ui";
import { SubmitButton } from "@/components/client";
import { BarsChart } from "@/components/charts";
import { WeekNav, weekFromParam } from "@/components/week-nav";
import { MaquinaPdf, type MaquinaReportData } from "@/components/reports";
import { MaquinaForm } from "../maquina-form";
import { saveHojaSemanal } from "../actions";

export default async function MaquinaPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ semana?: string }> }) {
  await requireUser();
  const id = Number((await params).id);
  const week = weekFromParam((await searchParams).semana);
  const days = weekDays(week);
  const [m] = await db.select().from(t.maquinas).where(eq(t.maquinas.id, id));
  if (!m) notFound();
  const ms = monthStart(week), me = monthEnd(week);
  const from12 = addDays(week, -7 * 11);
  const [tipos, clientes, proveedores, monthRows, weekly] = await Promise.all([
    listTiposTrabajo(), listClientes(), listProveedores(),
    db.select().from(t.maquinaRegistros).where(and(eq(t.maquinaRegistros.maquinaId, id), between(t.maquinaRegistros.date, ms < week ? ms : week, me > addDays(week, 6) ? me : addDays(week, 6)))).orderBy(asc(t.maquinaRegistros.date)),
    db.select({
      week: sql<string>`DATE_SUB(${t.maquinaRegistros.date}, INTERVAL WEEKDAY(${t.maquinaRegistros.date}) DAY)`.as("week"),
      hours: sql<number>`SUM(${t.maquinaRegistros.hours})`.mapWith(Number),
    }).from(t.maquinaRegistros).where(and(eq(t.maquinaRegistros.maquinaId, id), between(t.maquinaRegistros.date, from12, addDays(week, 6)))).groupBy(sql`week`),
  ]);
  const tipoMap = byId(tipos), cliMap = byId(clientes);
  const rowByDate = new Map(monthRows.map((r) => [r.date, r]));
  const weekRows = monthRows.filter((r) => r.date >= week && r.date <= addDays(week, 6));
  const sum = (rows: typeof monthRows, k: "hours" | "fuel" | "food" | "extra") => rows.reduce((a, r) => a + r[k], 0);
  const prov = m.proveedorId ? proveedores.find((p) => p.id === m.proveedorId) : undefined;
  const detail = [m.kind, m.brandModel, m.ownership === "alquilada" ? `Alquilada a ${prov?.name ?? "—"}` : "Propia", m.operator ? `Operador: ${m.operator}` : null].filter(Boolean).join(" · ");

  const toReport = (rows: typeof monthRows, period: string, file: string): MaquinaReportData => ({
    maquina: m.name, detail, period, file, hourlyCost: m.ownership === "alquilada" ? m.hourlyCost : null,
    rows: rows.map((r) => ({
      date: fmtDate(r.date), trabajo: r.tipoTrabajoId ? tipoMap.get(r.tipoTrabajoId)?.name ?? "" : "", cliente: r.clienteId ? cliMap.get(r.clienteId)?.name ?? "" : "",
      lugar: r.place ?? "", hours: r.hours, fuel: r.fuel, food: r.food, extra: r.extra, extraDetail: [r.extraDetail, r.notes].filter(Boolean).join(" · "),
    })),
  });
  const monthName = `${MESES[Number(ms.slice(5, 7)) - 1]} ${ms.slice(0, 4)}`;
  const monthOnly = monthRows.filter((r) => r.date >= ms && r.date <= me);
  const chart = Array.from({ length: 12 }, (_, i) => {
    const w = addDays(from12, 7 * i);
    return { semana: fmtDate(w, { year: false }), horas: weekly.find((x) => String(x.week).slice(0, 10) === w)?.hours ?? 0 };
  });

  return (
    <>
      <PageHeader
        back={{ href: "/maquinaria", label: "Todas las máquinas" }}
        title={<span className="flex items-center gap-3"><Tractor className="h-8 w-8" style={{ color: m.color }} />{m.name}</span>}
        subtitle={detail}
        actions={<Badge tone={m.ownership === "propia" ? "green" : "yellow"}>{m.ownership === "propia" ? "Propia" : `Alquilada · ${m.hourlyCost ? fmtMoney(m.hourlyCost) + "/h" : ""}`}</Badge>}
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Horas en la semana" value={fmtNum(sum(weekRows, "hours"))} icon={Clock} />
        <Stat label="Gasolina / diésel" value={fmtMoney(sum(weekRows, "fuel"))} icon={Fuel} tone="yellow" />
        <Stat label="Comida operador" value={fmtMoney(sum(weekRows, "food"))} icon={Utensils} tone="orange" />
        <Stat label="Pagos adicionales" value={fmtMoney(sum(weekRows, "extra"))} icon={Receipt} tone="blue" />
      </div>

      <Card title="Hoja de la semana" subtitle="Llena una fila por día. Deja en blanco los días que no trabajó."
        action={<div className="flex flex-wrap items-center gap-2"><WeekNav week={week} /></div>}>
        <form action={saveHojaSemanal} key={week}>
          <input type="hidden" name="maquinaId" value={id} />
          <input type="hidden" name="week" value={week} />
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Día</th><th>Horas</th><th>Trabajo</th><th>Cliente</th><th>Lugar</th><th>Gasolina $</th><th>Comida $</th><th>Adicional $</th><th>Detalle / notas</th></tr></thead>
              <tbody>{days.map((d) => {
                const r = rowByDate.get(d);
                const dow = new Date(d + "T12:00:00Z").getUTCDay();
                return (
                  <tr key={d}>
                    <td className="whitespace-nowrap font-semibold">{DIAS_CORTOS[dow]} {fmtDate(d, { year: false })}</td>
                    <td><input className="input input-sm w-20" name={`hours_${d}`} inputMode="decimal" defaultValue={r?.hours || ""} /></td>
                    <td><select className="input input-sm min-w-40" name={`tipo_${d}`} defaultValue={r?.tipoTrabajoId ?? ""}><option value="">—</option>{tipos.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></td>
                    <td><select className="input input-sm min-w-40" name={`cliente_${d}`} defaultValue={r?.clienteId ?? ""}><option value="">— Propio —</option>{clientes.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></td>
                    <td><input className="input input-sm min-w-32" name={`place_${d}`} defaultValue={r?.place ?? ""} /></td>
                    <td><input className="input input-sm w-24" name={`fuel_${d}`} inputMode="decimal" defaultValue={r?.fuel || ""} /></td>
                    <td><input className="input input-sm w-24" name={`food_${d}`} inputMode="decimal" defaultValue={r?.food || ""} /></td>
                    <td><input className="input input-sm w-24" name={`extra_${d}`} inputMode="decimal" defaultValue={r?.extra || ""} /></td>
                    <td><input className="input input-sm min-w-44" name={`extraDetail_${d}`} defaultValue={r?.extraDetail ?? ""} placeholder="Ej. repuesto, transporte" /></td>
                  </tr>
                );
              })}</tbody>
              <tfoot><tr>
                <td>Total</td><td className="tabular-nums">{fmtNum(sum(weekRows, "hours"))} h</td><td colSpan={3} />
                <td className="tabular-nums">{fmtMoney(sum(weekRows, "fuel"))}</td><td className="tabular-nums">{fmtMoney(sum(weekRows, "food"))}</td><td className="tabular-nums">{fmtMoney(sum(weekRows, "extra"))}</td>
                <td className="tabular-nums">Gastos: {fmtMoney(sum(weekRows, "fuel") + sum(weekRows, "food") + sum(weekRows, "extra"))}</td>
              </tr></tfoot>
            </table>
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            <SubmitButton className="btn btn-primary text-lg">Guardar hoja</SubmitButton>
            <MaquinaPdf label="PDF de esta semana" data={toReport(weekRows, `${fmtDate(week)} al ${fmtDate(addDays(week, 6))}`, `${m.name}-semana-${week}.pdf`)} />
            <MaquinaPdf label={`PDF de ${monthName}`} data={toReport(monthOnly, monthName, `${m.name}-${ms.slice(0, 7)}.pdf`)} />
          </div>
        </form>
      </Card>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card title="Horas trabajadas por semana" subtitle="Últimas 12 semanas">
          <BarsChart data={chart} xKey="semana" series={[{ key: "horas", label: "Horas", color: "var(--chart-1)" }]} />
        </Card>
        <details className="card self-start">
          <summary className="flex cursor-pointer items-center gap-2 text-lg font-semibold"><Settings2 className="h-5 w-5 text-primary" /> Editar datos de la máquina</summary>
          <div className="mt-5"><MaquinaForm m={m} proveedores={proveedores} /></div>
        </details>
      </div>
    </>
  );
}
