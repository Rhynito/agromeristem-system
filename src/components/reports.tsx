"use client";
import { PdfButton } from "./pdf-button";

/* ---------- Nómina semanal ---------- */
export type NominaReportData = {
  hacienda: string; weekLabel: string; file: string;
  lines: { name: string; labores: string; days: number; hours: number; base: number; extra: number; discount: number; total: number; paid: boolean }[];
};
export function NominaPdf({ data }: { data: NominaReportData }) {
  return (
    <PdfButton onClick={async () => {
      const P = await import("@/lib/pdf");
      const r = P.newReport(`Nómina – ${data.hacienda}`, `Semana: ${data.weekLabel}`);
      const total = data.lines.reduce((a, l) => a + l.total, 0);
      const paid = data.lines.filter((l) => l.paid).reduce((a, l) => a + l.total, 0);
      P.summaryBoxes(r, [
        { label: "Personas", value: String(data.lines.length) },
        { label: "Total nómina", value: P.money(total) },
        { label: "Pagado", value: P.money(paid) },
        { label: "Pendiente", value: P.money(total - paid) },
      ]);
      P.table(r, ["Trabajador", "Labor", "Días", "Horas", "Base", "Extra", "Desc.", "Total", "Estado"],
        data.lines.map((l) => [l.name, l.labores, P.numf(l.days), P.numf(l.hours), P.money(l.base), P.money(l.extra), P.money(l.discount), P.money(l.total), l.paid ? "Pagado" : "Pendiente"]),
        { numericCols: [2, 3, 4, 5, 6, 7], foot: [["TOTAL", "", "", "", "", "", "", P.money(total), ""]] });
      P.note(r, "Firma de quien entrega: ____________________        Firma de quien revisa: ____________________");
      P.save(r, data.file);
    }} />
  );
}

/* ---------- Inventario de plantas ---------- */
export type PlantasReportData = {
  hacienda: string; period: string; file: string; stock: number;
  totals: { entrada: number; salida: number; descarte: number; enferma: number; mutacion: number };
  monthly: { label: string; entrada: number; salida: number; enferma: number; mutacion: number }[];
  varieties: { variety: string; entrada: number; salida: number; descarte: number; enferma: number; mutacion: number; stock: number }[];
  problems: { date: string; type: string; variety: string; lot: string; quantity: number; description: string }[];
  list: { date: string; type: string; variety: string; lot: string; quantity: number; party: string }[];
};
export function PlantasPdf({ data }: { data: PlantasReportData }) {
  return (
    <PdfButton onClick={async () => {
      const P = await import("@/lib/pdf");
      const r = P.newReport(`Inventario de plantas – ${data.hacienda}`, `Periodo: ${data.period}`);
      P.summaryBoxes(r, [
        { label: "En inventario hoy", value: P.numf(data.stock) },
        { label: "Entradas", value: P.numf(data.totals.entrada) },
        { label: "Salidas", value: P.numf(data.totals.salida) },
        { label: "Descartes", value: P.numf(data.totals.descarte) },
        { label: "Enfermas", value: P.numf(data.totals.enferma) },
        { label: "Mutaciones", value: P.numf(data.totals.mutacion) },
      ]);
      if (data.monthly.length) {
        P.heading(r, "Movimientos por mes");
        P.barChart(r, data.monthly.map((m) => m.label), [
          { label: "Entradas", color: P.C.green, values: data.monthly.map((m) => m.entrada) },
          { label: "Salidas", color: P.C.blue, values: data.monthly.map((m) => m.salida) },
          { label: "Enfermas", color: P.C.yellow, values: data.monthly.map((m) => m.enferma) },
          { label: "Mutaciones", color: P.C.violet, values: data.monthly.map((m) => m.mutacion) },
        ]);
      }
      P.heading(r, "Inventario por variedad (acumulado)");
      P.table(r, ["Variedad", "Entradas", "Salidas", "Descartes", "Enfermas", "Mutaciones", "En inventario"],
        data.varieties.map((v) => [v.variety, P.numf(v.entrada), P.numf(v.salida), P.numf(v.descarte), P.numf(v.enferma), P.numf(v.mutacion), P.numf(v.stock)]),
        { numericCols: [1, 2, 3, 4, 5, 6], foot: [["TOTAL", "", "", "", "", "", P.numf(data.stock)]] });
      P.heading(r, "Plantas enfermas y mutaciones – descripción");
      if (data.problems.length) P.table(r, ["Fecha", "Tipo", "Variedad", "Lote", "Cant.", "Descripción del problema"],
        data.problems.map((p) => [p.date, p.type, p.variety, p.lot, P.numf(p.quantity), p.description]), { numericCols: [4] });
      else P.note(r, "No se registraron plantas enfermas ni mutaciones en este periodo.");
      P.heading(r, "Detalle de movimientos");
      P.table(r, ["Fecha", "Tipo", "Variedad", "Lote", "Origen / destino", "Cantidad"],
        data.list.map((p) => [p.date, p.type, p.variety, p.lot, p.party, P.numf(p.quantity)]), { numericCols: [5] });
      P.save(r, data.file);
    }} />
  );
}

/* ---------- Hoja de máquina ---------- */
export type MaquinaReportData = {
  maquina: string; detail: string; period: string; file: string;
  rows: { date: string; trabajo: string; cliente: string; lugar: string; hours: number; fuel: number; food: number; extra: number; extraDetail: string }[];
  hourlyCost: number | null;
};
export function MaquinaPdf({ data, label }: { data: MaquinaReportData; label?: string }) {
  return (
    <PdfButton label={label} onClick={async () => {
      const P = await import("@/lib/pdf");
      const r = P.newReport(`Hoja de trabajo – ${data.maquina}`, `${data.detail}   ·   Periodo: ${data.period}`, { landscape: true });
      const sum = (k: "hours" | "fuel" | "food" | "extra") => data.rows.reduce((a, x) => a + x[k], 0);
      const gastos = sum("fuel") + sum("food") + sum("extra");
      const boxes = [
        { label: "Horas trabajadas", value: P.numf(sum("hours")) },
        { label: "Gasolina / diésel", value: P.money(sum("fuel")) },
        { label: "Comida operador", value: P.money(sum("food")) },
        { label: "Pagos adicionales", value: P.money(sum("extra")) },
        { label: "Total gastos", value: P.money(gastos) },
      ];
      if (data.hourlyCost) boxes.push({ label: `Alquiler (${P.money(data.hourlyCost)}/h)`, value: P.money(data.hourlyCost * sum("hours")) });
      P.summaryBoxes(r, boxes);
      P.table(r, ["Fecha", "Trabajo", "Cliente", "Lugar", "Horas", "Gasolina", "Comida", "Adicional", "Detalle adicional", "Total día"],
        data.rows.map((x) => [x.date, x.trabajo, x.cliente, x.lugar, P.numf(x.hours), P.money(x.fuel), P.money(x.food), P.money(x.extra), x.extraDetail, P.money(x.fuel + x.food + x.extra)]),
        { numericCols: [4, 5, 6, 7, 9], foot: [["TOTAL", "", "", "", P.numf(sum("hours")), P.money(sum("fuel")), P.money(sum("food")), P.money(sum("extra")), "", P.money(gastos)]] });
      if (data.rows.length > 1) {
        P.heading(r, "Horas por día");
        P.barChart(r, data.rows.map((x) => x.date.slice(0, 5)), [{ label: "Horas", color: P.C.green, values: data.rows.map((x) => x.hours) }], { height: 45 });
      }
      P.note(r, "Firma del operador: ____________________        Firma de quien revisa: ____________________");
      P.save(r, data.file);
    }} />
  );
}
