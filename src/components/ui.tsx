import Link from "next/link";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export function PageHeader({ title, subtitle, actions, back }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="mb-6">
      {back && (
        <Link href={back.href} className="mb-2 inline-flex items-center gap-1 text-base font-medium text-primary hover:underline">
          ← {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">{title}</h1>
          {subtitle && <p className="mt-1 text-base text-muted">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}

export function Card({ title, subtitle, icon: Icon, action, children, className = "", id }: { title?: ReactNode; subtitle?: ReactNode; icon?: LucideIcon; action?: ReactNode; children?: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={`card scroll-mt-6 ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            {title && (
              <h2 className="card-title flex items-center gap-2">
                {Icon && <Icon className="h-5 w-5 text-primary" aria-hidden />}
                {title}
              </h2>
            )}
            {subtitle && <p className="card-sub mt-0.5">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

const tones = {
  green: "bg-primary-soft text-primary",
  yellow: "bg-accent-soft text-accent-ink",
  red: "bg-danger-soft text-danger",
  blue: "bg-info-soft text-info",
  orange: "bg-warning-soft text-warning",
  gray: "bg-surface-2 text-muted",
} as const;
export type Tone = keyof typeof tones;

export function Stat({ label, value, hint, icon: Icon, tone = "green", href }: { label: string; value: ReactNode; hint?: ReactNode; icon?: LucideIcon; tone?: Tone; href?: string }) {
  const body = (
    <div className="card flex h-full items-start justify-between gap-3 transition-colors hover:border-primary/40">
      <div className="min-w-0">
        <p className="text-base font-medium text-muted">{label}</p>
        <p className="mt-2 text-3xl font-bold tabular-nums text-ink">{value}</p>
        {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
      </div>
      {Icon && (
        <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${tones[tone]}`}>
          <Icon className="h-6 w-6" aria-hidden />
        </span>
      )}
    </div>
  );
  return href ? <Link href={href} className="block">{body}</Link> : body;
}

export function Badge({ children, tone = "gray", color }: { children: ReactNode; tone?: Tone; color?: string }) {
  if (color) {
    return (
      <span className="badge border border-line bg-surface text-ink">
        <span className="dot" style={{ background: color }} />
        {children}
      </span>
    );
  }
  return <span className={`badge ${tones[tone]}`}>{children}</span>;
}

export function Empty({ title, children, icon: Icon }: { title: string; children?: ReactNode; icon?: LucideIcon }) {
  return (
    <div className="rounded-xl border border-dashed border-line px-6 py-10 text-center">
      {Icon && <Icon className="mx-auto mb-3 h-10 w-10 text-muted" aria-hidden />}
      <p className="text-lg font-semibold text-ink">{title}</p>
      {children && <div className="mt-1 text-base text-muted">{children}</div>}
    </div>
  );
}

export function Field({ label, hint, children, className = "" }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="label">{label}</span>
      {children}
      {hint && <span className="hint block">{hint}</span>}
    </label>
  );
}

export function Tabs({ items, active }: { items: { href: string; label: string; key: string; icon?: LucideIcon }[]; active: string }) {
  return (
    <nav className="mb-6 flex gap-1 overflow-x-auto rounded-2xl border border-line bg-surface p-1.5" aria-label="Secciones">
      {items.map(({ href, label, key, icon: Icon }) => {
        const on = key === active;
        return (
          <Link
            key={key}
            href={href}
            aria-current={on ? "page" : undefined}
            className={`flex items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2.5 text-base font-semibold transition-colors ${on ? "bg-primary text-primary-ink" : "text-muted hover:bg-surface-2 hover:text-ink"}`}
          >
            {Icon && <Icon className="h-5 w-5" aria-hidden />}
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Barra de progreso simple con texto. */
export function Progress({ value, max, color = "var(--primary)" }: { value: number; max: number; color?: string }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

export function SelectOptions({ items, placeholder }: { items: { id: number; name: string }[]; placeholder?: string }) {
  return (
    <>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {items.map((i) => (
        <option key={i.id} value={i.id}>{i.name}</option>
      ))}
    </>
  );
}

/** Paleta de colores sugeridos para listas editables. */
export const SWATCHES = ["#2e7d32", "#66bb6a", "#9ccc65", "#f2c230", "#f59e0b", "#ef6c00", "#e53935", "#d81b60", "#8e24aa", "#5e35b1", "#1e88e5", "#00897b", "#6d4c41", "#546e7a"];

export function FileLink({ id, label = "Ver archivo" }: { id: number | null | undefined; label?: string }) {
  if (!id) return null;
  return (
    <a href={`/api/archivos/${id}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-base font-medium text-primary hover:underline">
      📎 {label}
    </a>
  );
}
