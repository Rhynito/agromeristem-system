import { isValidDate, today } from "@/lib/dates";

export function periodFromParams(sp: { desde?: string; hasta?: string }, defaultFrom: string) {
  const from = isValidDate(sp.desde) ? sp.desde : defaultFrom;
  const to = isValidDate(sp.hasta) ? sp.hasta : today();
  return from <= to ? { from, to } : { from: to, to: from };
}

export function PeriodFilter({ from, to, extra }: { from: string; to: string; extra?: React.ReactNode }) {
  return (
    <form className="flex flex-wrap items-end gap-2">
      <label><span className="label">Desde</span><input type="date" name="desde" defaultValue={from} className="input input-sm min-h-10" /></label>
      <label><span className="label">Hasta</span><input type="date" name="hasta" defaultValue={to} className="input input-sm min-h-10" /></label>
      {extra}
      <button className="btn btn-secondary btn-sm min-h-10">Ver</button>
    </form>
  );
}
