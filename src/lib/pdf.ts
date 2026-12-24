"use client";
// Generador de reportes PDF (se arma en el navegador). Tablas claras + gráficos simples de barras.
import { jsPDF } from "jspdf";
import autoTable, { type RowInput } from "jspdf-autotable";

const GREEN: [number, number, number] = [46, 125, 50];
const YELLOW: [number, number, number] = [242, 194, 48];
const INK: [number, number, number] = [23, 38, 26];
const MUTED: [number, number, number] = [86, 104, 90];

export type Report = { doc: jsPDF; y: number; landscape: boolean };

export function newReport(title: string, subtitle: string, opts: { landscape?: boolean } = {}): Report {
  const doc = new jsPDF({ orientation: opts.landscape ? "landscape" : "portrait", unit: "mm", format: "a4" });
  const w = doc.internal.pageSize.getWidth();
  doc.setFillColor(...GREEN);
  doc.rect(0, 0, w, 24, "F");
  doc.setFillColor(...YELLOW);
  doc.rect(0, 24, w, 1.5, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("AGROMERISTEM", 14, 11);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(`Generado el ${new Date().toLocaleDateString("es-EC", { day: "numeric", month: "long", year: "numeric" })}`, w - 14, 11, { align: "right" });
  doc.setFontSize(12);
  doc.text(title, 14, 19);
  doc.setTextColor(...MUTED);
  doc.setFontSize(10);
  doc.text(subtitle, 14, 33);
  return { doc, y: 39, landscape: !!opts.landscape };
}

function ensureSpace(r: Report, h: number) {
  const ph = r.doc.internal.pageSize.getHeight();
  if (r.y + h > ph - 16) {
    r.doc.addPage();
    r.y = 16;
  }
}

export function heading(r: Report, text: string) {
  ensureSpace(r, 14);
  r.doc.setTextColor(...INK);
  r.doc.setFont("helvetica", "bold");
  r.doc.setFontSize(12);
  r.doc.text(text, 14, r.y + 5);
  r.y += 9;
}

/** Recuadros de resumen (etiqueta + valor). */
export function summaryBoxes(r: Report, items: { label: string; value: string }[]) {
  const w = r.doc.internal.pageSize.getWidth() - 28;
  const perRow = Math.min(items.length, r.landscape ? 6 : 4);
  const bw = (w - (perRow - 1) * 4) / perRow;
  items.forEach((it, i) => {
    const col = i % perRow;
    if (col === 0) ensureSpace(r, 20);
    const x = 14 + col * (bw + 4);
    r.doc.setFillColor(243, 246, 240);
    r.doc.setDrawColor(219, 228, 213);
    r.doc.roundedRect(x, r.y, bw, 17, 2, 2, "FD");
    r.doc.setTextColor(...MUTED);
    r.doc.setFont("helvetica", "normal");
    r.doc.setFontSize(8.5);
    r.doc.text(it.label, x + 3, r.y + 5.5);
    r.doc.setTextColor(...INK);
    r.doc.setFont("helvetica", "bold");
    r.doc.setFontSize(12.5);
    r.doc.text(it.value, x + 3, r.y + 13);
    if (col === perRow - 1 || i === items.length - 1) r.y += 21;
  });
}

export function table(r: Report, head: string[], body: RowInput[], opts: { foot?: RowInput[]; numericCols?: number[] } = {}) {
  const numeric = new Set(opts.numericCols ?? []);
  autoTable(r.doc, {
    startY: r.y,
    head: [head],
    body,
    foot: opts.foot,
    theme: "grid",
    margin: { left: 14, right: 14 },
    styles: { fontSize: 9, cellPadding: 2.2, lineColor: [219, 228, 213], lineWidth: 0.2, textColor: INK, overflow: "linebreak" },
    headStyles: { fillColor: GREEN, textColor: 255, fontStyle: "bold" },
    footStyles: { fillColor: [253, 243, 207], textColor: INK, fontStyle: "bold" },
    alternateRowStyles: { fillColor: [247, 250, 245] },
    columnStyles: Object.fromEntries([...numeric].map((c) => [c, { halign: "right" }])),
    didParseCell: (d) => {
      if ((d.section === "head" || d.section === "foot") && numeric.has(d.column.index)) d.cell.styles.halign = "right";
    },
  });
  // @ts-expect-error lastAutoTable es agregado por el plugin
  r.y = (r.doc.lastAutoTable?.finalY ?? r.y) + 8;
}

/** Gráfico de barras agrupadas dibujado a mano (se imprime nítido). */
export function barChart(r: Report, labels: string[], series: { label: string; color: [number, number, number]; values: number[] }[], opts: { height?: number; money?: boolean } = {}) {
  const h = opts.height ?? 60;
  ensureSpace(r, h + 18);
  const doc = r.doc;
  const x0 = 30, w = doc.internal.pageSize.getWidth() - 14 - x0, y0 = r.y + 4;
  const max = Math.max(1, ...series.flatMap((s) => s.values));
  const nice = Math.pow(10, Math.floor(Math.log10(max)));
  const top = Math.ceil(max / nice) * nice;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  for (let i = 0; i <= 4; i++) {
    const v = (top / 4) * i;
    const y = y0 + h - (h * i) / 4;
    doc.setDrawColor(225, 232, 222);
    doc.line(x0, y, x0 + w, y);
    doc.setTextColor(...MUTED);
    doc.text(opts.money ? `$${Math.round(v).toLocaleString("es-EC")}` : Math.round(v).toLocaleString("es-EC"), x0 - 2, y + 1, { align: "right" });
  }
  const group = w / Math.max(1, labels.length);
  const bw = Math.min(8, (group * 0.75) / series.length);
  labels.forEach((lab, i) => {
    const gx = x0 + i * group + (group - bw * series.length) / 2;
    series.forEach((s, j) => {
      const bh = (h * (s.values[i] ?? 0)) / top;
      doc.setFillColor(...s.color);
      if (bh > 0) doc.rect(gx + j * bw, y0 + h - bh, bw - 0.6, bh, "F");
    });
    doc.setTextColor(...MUTED);
    doc.text(lab, x0 + i * group + group / 2, y0 + h + 4, { align: "center" });
  });
  let lx = x0;
  series.forEach((s) => {
    doc.setFillColor(...s.color);
    doc.circle(lx + 1.5, y0 + h + 9, 1.4, "F");
    doc.setTextColor(...INK);
    doc.setFontSize(8.5);
    doc.text(s.label, lx + 4, y0 + h + 10);
    lx += doc.getTextWidth(s.label) + 12;
  });
  r.y = y0 + h + 16;
}

export function note(r: Report, text: string) {
  ensureSpace(r, 10);
  r.doc.setTextColor(...MUTED);
  r.doc.setFont("helvetica", "normal");
  r.doc.setFontSize(9);
  const lines = r.doc.splitTextToSize(text, r.doc.internal.pageSize.getWidth() - 28);
  r.doc.text(lines, 14, r.y + 4);
  r.y += lines.length * 4.5 + 4;
}

export function save(r: Report, filename: string) {
  const n = r.doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    r.doc.setPage(i);
    r.doc.setFontSize(8);
    r.doc.setTextColor(...MUTED);
    r.doc.text(`Página ${i} de ${n}`, r.doc.internal.pageSize.getWidth() - 14, r.doc.internal.pageSize.getHeight() - 8, { align: "right" });
  }
  r.doc.save(filename);
}

export const money = (n: number) => new Intl.NumberFormat("es-EC", { style: "currency", currency: "USD" }).format(n);
export const numf = (n: number) => new Intl.NumberFormat("es-EC", { maximumFractionDigits: 2 }).format(n);
export const C = { green: [46, 139, 62] as [number, number, number], blue: [37, 125, 224] as [number, number, number], yellow: [242, 166, 0] as [number, number, number], violet: [106, 76, 226] as [number, number, number], red: [236, 70, 71] as [number, number, number] };
