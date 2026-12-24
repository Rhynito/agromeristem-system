"use client";
import { useState } from "react";
import { CheckCheck, Eraser } from "lucide-react";
import { DIAS_CORTOS } from "@/lib/format";

type Labor = { id: number; name: string; color: string; payType: string; defaultQty: number; rate: number };
type Worker = { id: number; name: string; defaultLaborId: number | null; customRate: number | null };
type Cell = { laborId: number | ""; qty: string };

export function AttendanceGrid({ workers, labores, days, initial }: { workers: Worker[]; labores: Labor[]; days: string[]; initial: Record<string, { laborId: number; quantity: number }> }) {
  const lab = new Map(labores.map((l) => [l.id, l]));
  const [cells, setCells] = useState<Record<string, Cell>>(() => {
    const c: Record<string, Cell> = {};
    for (const w of workers) for (const d of days) {
      const v = initial[`${w.id}_${d}`];
      c[`${w.id}_${d}`] = v ? { laborId: v.laborId, qty: String(v.quantity) } : { laborId: "", qty: "" };
    }
    return c;
  });
  const set = (k: string, patch: Partial<Cell>) => setCells((s) => ({ ...s, [k]: { ...s[k], ...patch } }));

  /** Labor habitual de la persona (o la primera de la lista si no tiene). */
  const defaultFor = (w: Worker) => (w.defaultLaborId ? lab.get(w.defaultLaborId) : undefined) ?? labores[0];
  const present = (w: Worker): Cell => { const l = defaultFor(w); return l ? { laborId: l.id, qty: String(l.defaultQty) } : { laborId: "", qty: "" }; };

  const fillDefaults = (workDays: number, only?: Worker) => {
    setCells((s) => {
      const n = { ...s };
      for (const w of only ? [only] : workers) {
        days.slice(0, workDays).forEach((d) => {
          const k = `${w.id}_${d}`;
          if (!n[k].laborId) n[k] = present(w);
        });
      }
      return n;
    });
  };

  const rate = (w: Worker, l: Labor) => (w.customRate != null && w.defaultLaborId === l.id ? w.customRate : l.rate);
  const totalFor = (w: Worker) => days.reduce((a, d) => {
    const c = cells[`${w.id}_${d}`];
    const l = c.laborId ? lab.get(c.laborId) : undefined;
    return l ? a + (Number(c.qty.replace(",", ".")) || 0) * rate(w, l) : a;
  }, 0);
  const money = new Intl.NumberFormat("es-EC", { style: "currency", currency: "USD" });

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => fillDefaults(5)}><CheckCheck className="h-4 w-4" /> Todos presentes lun–vie</button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => fillDefaults(6)}><CheckCheck className="h-4 w-4" /> Todos presentes lun–sáb</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCells((s) => Object.fromEntries(Object.keys(s).map((k) => [k, { laborId: "", qty: "" }])))}><Eraser className="h-4 w-4" /> Limpiar todo</button>
      </div>
      <div className="flex flex-wrap gap-3 pb-3">
        {labores.map((l) => (
          <span key={l.id} className="flex items-center gap-2 text-sm text-ink"><span className="dot" style={{ background: l.color }} />{l.name} <span className="text-muted">({l.payType === "hora" ? "horas" : "días"})</span></span>
        ))}
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 bg-surface-2">Trabajador</th>
              {days.map((d) => {
                const [, , dd] = d.split("-");
                const dow = new Date(d + "T12:00:00Z").getUTCDay();
                return <th key={d} className="text-center">{DIAS_CORTOS[dow]} {Number(dd)}</th>;
              })}
              <th className="num">Total</th>
            </tr>
          </thead>
          <tbody>
            {workers.map((w) => {
              const habitual = defaultFor(w);
              return (
                <tr key={w.id}>
                  <td className="sticky left-0 z-10 bg-surface align-top">
                    <p className="whitespace-nowrap font-semibold">{w.name}</p>
                    {habitual && <p className="flex items-center gap-1.5 whitespace-nowrap text-xs text-muted"><span className="dot" style={{ background: habitual.color }} />{habitual.name}{!w.defaultLaborId && " (sin labor fija)"}</p>}
                    <button type="button" className="mt-1 text-xs font-semibold text-primary hover:underline" onClick={() => fillDefaults(6, w)}>Marcar lun–sáb</button>
                  </td>
                  {days.map((d) => {
                    const k = `${w.id}_${d}`;
                    const c = cells[k];
                    const l = c.laborId ? lab.get(c.laborId) : undefined;
                    const changed = l && habitual && l.id !== habitual.id;
                    return (
                      <td key={d} className="p-1.5 align-top" style={l ? { background: `color-mix(in srgb, ${l.color} 16%, transparent)` } : undefined}>
                        <div className="flex min-w-32 flex-col gap-1.5">
                          <label className="flex cursor-pointer items-center gap-2 rounded-lg px-1 py-1 text-sm font-semibold">
                            <input
                              type="checkbox"
                              className="h-6 w-6 shrink-0 accent-[var(--primary)]"
                              checked={!!l}
                              onChange={(e) => set(k, e.target.checked ? present(w) : { laborId: "", qty: "" })}
                              aria-label={`${w.name} trabajó el ${d}`}
                            />
                            <span className={l ? "text-ink" : "text-muted font-normal"}>{l ? "Vino" : "No vino"}</span>
                          </label>
                          {l && (
                            <>
                              <select
                                name={`l_${k}`}
                                className={`input input-sm ${changed ? "border-warning font-semibold" : ""}`}
                                value={c.laborId}
                                onChange={(e) => {
                                  const nl = lab.get(Number(e.target.value));
                                  if (nl) set(k, { laborId: nl.id, qty: c.qty && l.payType === nl.payType ? c.qty : String(nl.defaultQty) });
                                }}
                                aria-label={`Labor de ${w.name} el ${d}`}
                                title={changed ? "Labor distinta a la habitual" : "Labor habitual"}
                              >
                                {labores.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                              </select>
                              <label className="flex items-center gap-1 text-xs text-muted">
                                <input name={`q_${k}`} className="input input-sm w-16" inputMode="decimal" value={c.qty} onChange={(e) => set(k, { qty: e.target.value })} aria-label={`Cantidad de ${w.name} el ${d}`} />
                                {l.payType === "hora" ? "horas" : "día(s)"}
                              </label>
                            </>
                          )}
                        </div>
                      </td>
                    );
                  })}
                  <td className="num align-top font-semibold">{money.format(totalFor(w))}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr><td colSpan={days.length + 1}>Total de la semana</td><td className="num">{money.format(workers.reduce((a, w) => a + totalFor(w), 0))}</td></tr>
          </tfoot>
        </table>
      </div>
    </>
  );
}
