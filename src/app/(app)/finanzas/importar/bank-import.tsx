"use client";
import { useMemo, useState, useTransition } from "react";
import Papa from "papaparse";
import { Landmark } from "lucide-react";
import { importBank, type BankRow } from "../actions";

type Table = string[][];

function parseAmount(v: unknown): number {
  if (typeof v === "number") return v;
  let s = String(v ?? "").trim().replace(/[$\s]/g, "");
  if (!s) return 0;
  let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  if (s.endsWith("-")) { neg = true; s = s.slice(0, -1); }
  const lc = s.lastIndexOf(","), ld = s.lastIndexOf(".");
  if (lc > -1 && ld > -1) s = lc > ld ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  else if (lc > -1) s = /,\d{1,2}$/.test(s) ? s.replace(",", ".") : s.replace(/,/g, "");
  const n = Number(s);
  return Number.isFinite(n) ? (neg ? -Math.abs(n) : n) : 0;
}

function parseDate(v: unknown): string {
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  const s = String(v ?? "").trim();
  let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (m) return `${m[3].length === 2 ? "20" + m[3] : m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  const num = Number(s);
  if (Number.isFinite(num) && num > 30000 && num < 80000) return new Date(Date.UTC(1899, 11, 30) + num * 86400000).toISOString().slice(0, 10);
  return "";
}

const guess = (header: string[], ...words: string[]) => header.findIndex((h) => words.some((w) => h.toLowerCase().includes(w)));

export function BankImport() {
  const [table, setTable] = useState<Table | null>(null);
  const [headerRow, setHeaderRow] = useState(0);
  const [map, setMap] = useState({ date: -1, desc: -1, amount: -1, debit: -1, credit: -1, ref: -1 });
  const [mode, setMode] = useState<"single" | "split">("split");
  const [account, setAccount] = useState("Cuenta principal");
  const [result, setResult] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const header = table?.[headerRow] ?? [];
  const autoMap = (h: string[]) => {
    const debit = guess(h, "débito", "debito", "retiro", "cargo", "egreso");
    const credit = guess(h, "crédito", "credito", "depósito", "deposito", "abono", "ingreso");
    setMode(debit >= 0 && credit >= 0 ? "split" : "single");
    setMap({ date: guess(h, "fecha", "date"), desc: guess(h, "concepto", "descrip", "detalle", "transac"), amount: guess(h, "monto", "valor", "importe", "amount"), debit, credit, ref: guess(h, "documento", "referencia", "comprobante", "número", "numero") });
  };

  const load = async (file: File) => {
    setResult(null);
    let rows: Table;
    if (/\.xlsx$/i.test(file.name)) {
      const { readSheet } = await import("read-excel-file/browser");
      const data = (await readSheet(file)) as unknown[][];
      rows = data.map((r) => r.map((c) => (c instanceof Date ? c.toISOString().slice(0, 10) : String(c ?? ""))));
    } else {
      const text = await file.text();
      // Detecta el separador mirando la línea de títulos (los bancos usan ; , o tabulador)
      const sample = text.split(/\r?\n/).find((l) => /fecha/i.test(l)) ?? text.split(/\r?\n/)[0] ?? "";
      const delimiter = [";", "\t", ",", "|"].sort((a, b) => sample.split(b).length - sample.split(a).length)[0];
      rows = Papa.parse<string[]>(text, { skipEmptyLines: true, delimiter }).data;
    }
    const hi = Math.max(0, rows.findIndex((r) => r.some((c) => /fecha/i.test(String(c)))));
    setTable(rows);
    setHeaderRow(hi);
    autoMap(rows[hi] ?? []);
  };

  const parsed: BankRow[] = useMemo(() => {
    if (!table) return [];
    return table.slice(headerRow + 1).map((r) => {
      const amount = mode === "single" ? parseAmount(r[map.amount]) : parseAmount(r[map.credit]) - Math.abs(parseAmount(r[map.debit]));
      return { date: parseDate(r[map.date]), description: String(r[map.desc] ?? "").trim(), amount, reference: map.ref >= 0 ? String(r[map.ref] ?? "") : "" };
    }).filter((r) => r.date && r.amount !== 0);
  }, [table, headerRow, map, mode]);

  const sel = (key: keyof typeof map, label: string) => (
    <label className="block">
      <span className="label">{label}</span>
      <select className="input" value={map[key]} onChange={(e) => setMap({ ...map, [key]: Number(e.target.value) })}>
        <option value={-1}>— Ninguna —</option>
        {header.map((h, i) => <option key={i} value={i}>{h || `Columna ${i + 1}`}</option>)}
      </select>
    </label>
  );
  const money = new Intl.NumberFormat("es-EC", { style: "currency", currency: "USD" });

  return (
    <div className="space-y-5">
      <label className="block">
        <span className="label">Archivo del banco (CSV o Excel .xlsx)</span>
        <input type="file" accept=".csv,.txt,.xlsx" className="input" onChange={(e) => e.target.files?.[0] && load(e.target.files[0])} />
        <span className="hint block">Descárgalo de la banca en línea (estado de cuenta / movimientos). Si es .xls antiguo, ábrelo en Excel y guárdalo como .xlsx.</span>
      </label>
      {table && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block"><span className="label">Fila de títulos</span>
              <select className="input" value={headerRow} onChange={(e) => { const i = Number(e.target.value); setHeaderRow(i); autoMap(table[i] ?? []); }}>
                {table.slice(0, 30).map((r, i) => <option key={i} value={i}>Fila {i + 1}: {r.slice(0, 4).join(" | ").slice(0, 60)}</option>)}
              </select>
            </label>
            <label className="block"><span className="label">Nombre de la cuenta</span><input className="input" value={account} onChange={(e) => setAccount(e.target.value)} /></label>
            <label className="block"><span className="label">¿Cómo vienen los montos?</span>
              <select className="input" value={mode} onChange={(e) => setMode(e.target.value as "single" | "split")}>
                <option value="split">Dos columnas: débito y crédito</option>
                <option value="single">Una columna (negativos = gastos)</option>
              </select>
            </label>
            {sel("date", "Columna de fecha")}
            {sel("desc", "Columna de descripción")}
            {mode === "single" ? sel("amount", "Columna de monto") : <>{sel("debit", "Columna de débitos (salidas)")}{sel("credit", "Columna de créditos (entradas)")}</>}
            {sel("ref", "Columna de referencia (opcional)")}
          </div>
          <div>
            <p className="mb-2 font-semibold">Vista previa: {parsed.length} movimientos · Entradas {money.format(parsed.filter((r) => r.amount > 0).reduce((a, r) => a + r.amount, 0))} · Salidas {money.format(Math.abs(parsed.filter((r) => r.amount < 0).reduce((a, r) => a + r.amount, 0)))}</p>
            <div className="table-wrap max-h-80 overflow-y-auto">
              <table className="table text-sm">
                <thead><tr><th>Fecha</th><th>Descripción</th><th className="num">Monto</th></tr></thead>
                <tbody>{parsed.slice(0, 50).map((r, i) => (
                  <tr key={i}><td>{r.date}</td><td>{r.description}</td><td className={`num font-semibold ${r.amount > 0 ? "text-primary" : "text-danger"}`}>{money.format(r.amount)}</td></tr>
                ))}</tbody>
              </table>
            </div>
          </div>
          <button className="btn btn-primary text-lg" disabled={pending || parsed.length === 0}
            onClick={() => start(async () => { const r = await importBank(parsed, account); setResult(`Listo: ${r.added} nuevos, ${r.skipped} repetidos u omitidos.`); setTable(null); })}>
            <Landmark className="h-5 w-5" /> {pending ? "Importando…" : `Importar ${parsed.length} movimientos`}
          </button>
        </>
      )}
      {result && <p className="rounded-xl bg-primary-soft px-4 py-3 font-semibold text-primary">{result} Revísalos en <a className="underline" href="/finanzas/movimientos?origen=banco">Movimientos</a> y ponles categoría.</p>}
    </div>
  );
}
