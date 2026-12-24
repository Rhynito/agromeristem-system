"use client";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, LineChart, Line, PieChart, Pie, Cell,
} from "recharts";

export type Series = { key: string; label: string; color: string };

const moneyFmt = new Intl.NumberFormat("es-EC", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const numFmt = new Intl.NumberFormat("es-EC", { maximumFractionDigits: 1 });
const fmt = (money?: boolean) => (v: number) => (money ? moneyFmt.format(v) : numFmt.format(v));

const axis = { stroke: "var(--muted)", fontSize: 13, tickLine: false, axisLine: false } as const;

function TooltipBox({ active, payload, label, money }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string; money?: boolean }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-line bg-surface px-4 py-3 text-sm shadow-lg">
      <p className="mb-1 font-semibold text-ink">{label}</p>
      {payload.map((p) => (
        <p key={p.name} className="flex items-center gap-2 text-ink">
          <span className="dot" style={{ background: p.color }} />
          <span className="text-muted">{p.name}:</span>
          <span className="font-semibold tabular-nums">{fmt(money)(p.value)}</span>
        </p>
      ))}
    </div>
  );
}

function DataTable({ data, xKey, series, money }: { data: Record<string, string | number>[]; xKey: string; series: Series[]; money?: boolean }) {
  return (
    <details className="mt-3">
      <summary className="cursor-pointer text-sm font-medium text-primary">Ver los datos en tabla</summary>
      <div className="table-wrap mt-2">
        <table className="table text-sm">
          <thead><tr><th></th>{series.map((s) => <th key={s.key} className="num">{s.label}</th>)}</tr></thead>
          <tbody>
            {data.map((d, i) => (
              <tr key={i}><td>{d[xKey]}</td>{series.map((s) => <td key={s.key} className="num">{fmt(money)(Number(d[s.key] ?? 0))}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export function BarsChart({ data, xKey, series, money, height = 280, stacked }: { data: Record<string, string | number>[]; xKey: string; series: Series[]; money?: boolean; height?: number; stacked?: boolean }) {
  return (
    <div>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={2} barCategoryGap="22%">
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis dataKey={xKey} {...axis} />
            <YAxis {...axis} width={money ? 72 : 60} tickFormatter={fmt(money)} />
            <Tooltip content={<TooltipBox money={money} />} cursor={{ fill: "var(--surface-2)" }} />
            {series.length > 1 && <Legend wrapperStyle={{ fontSize: 14, color: "var(--text)" }} iconType="circle" itemSorter={null} />}
            {series.map((s) => (
              <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} radius={stacked ? 0 : [4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} stackId={stacked ? "a" : undefined} stroke="var(--surface)" strokeWidth={stacked ? 2 : 0} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <DataTable data={data} xKey={xKey} series={series} money={money} />
    </div>
  );
}

export function LinesChart({ data, xKey, series, money, height = 280 }: { data: Record<string, string | number>[]; xKey: string; series: Series[]; money?: boolean; height?: number }) {
  return (
    <div>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis dataKey={xKey} {...axis} />
            <YAxis {...axis} width={money ? 72 : 60} tickFormatter={fmt(money)} />
            <Tooltip content={<TooltipBox money={money} />} />
            {series.length > 1 && <Legend wrapperStyle={{ fontSize: 14 }} iconType="circle" itemSorter={null} />}
            {series.map((s) => (
              <Line key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={s.color} strokeWidth={2} dot={{ r: 4, strokeWidth: 2, stroke: "var(--surface)", fill: s.color }} activeDot={{ r: 6 }} isAnimationActive={false} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <DataTable data={data} xKey={xKey} series={series} money={money} />
    </div>
  );
}

export function DonutChart({ data, money, height = 220, center }: { data: { name: string; value: number; color: string }[]; money?: boolean; height?: number; center?: string }) {
  const total = data.reduce((a, b) => a + b.value, 0);
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative shrink-0" style={{ height, width: height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={total ? data : [{ name: "Sin datos", value: 1, color: "var(--chart-grid)" }]} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="95%" paddingAngle={total ? 2 : 0} stroke="var(--surface)" strokeWidth={2} isAnimationActive={false}>
              {(total ? data : [{ color: "var(--chart-grid)" }]).map((d, i) => <Cell key={i} fill={d.color} />)}
            </Pie>
            {total > 0 && <Tooltip content={<TooltipBox money={money} />} />}
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="text-xl font-bold tabular-nums text-ink">{center ?? fmt(money)(total)}</p>
            <p className="text-xs text-muted">total</p>
          </div>
        </div>
      </div>
      <ul className="w-full min-w-0 space-y-2">
        {data.map((d) => (
          <li key={d.name} className="flex min-w-0 items-center gap-2 text-base">
            <span className="dot" style={{ background: d.color }} />
            <span className="flex-1 truncate text-ink">{d.name}</span>
            <span className="font-semibold tabular-nums text-ink">{fmt(money)(d.value)}</span>
            <span className="w-12 text-right text-sm text-muted tabular-nums">{total ? Math.round((d.value / total) * 100) : 0}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
