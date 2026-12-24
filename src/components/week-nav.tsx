import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { addDays, today, weekStart } from "@/lib/dates";
import { fmtDate } from "@/lib/format";

export function WeekNav({ week, param = "semana" }: { week: string; param?: string }) {
  const current = weekStart(today());
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link href={`?${param}=${addDays(week, -7)}`} className="btn btn-secondary btn-sm" aria-label="Semana anterior"><ChevronLeft className="h-5 w-5" /> Anterior</Link>
      <span className="rounded-xl bg-surface-2 px-4 py-2 text-base font-semibold tabular-nums">
        {fmtDate(week, { year: false })} – {fmtDate(addDays(week, 6))}
      </span>
      <Link href={`?${param}=${addDays(week, 7)}`} className="btn btn-secondary btn-sm" aria-label="Semana siguiente">Siguiente <ChevronRight className="h-5 w-5" /></Link>
      {week !== current && <Link href={`?${param}=${current}`} className="btn btn-ghost btn-sm">Ir a esta semana</Link>}
    </div>
  );
}

export function weekFromParam(v: string | undefined) {
  return v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? weekStart(v) : weekStart(today());
}
