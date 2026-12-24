"use client";
import { useEffect, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";
import { CheckCircle2, AlertTriangle, X } from "lucide-react";

export function SubmitButton({ children, className = "btn btn-primary", pendingText = "Guardando…", name, value }: { children: ReactNode; className?: string; pendingText?: string; name?: string; value?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} name={name} value={value}>
      {pending ? pendingText : children}
    </button>
  );
}

/** Botón que pide confirmación antes de enviar (para eliminar). */
export function ConfirmButton({ children, message = "¿Seguro que quieres eliminar esto?", className = "btn btn-danger btn-sm", formAction }: { children: ReactNode; message?: string; className?: string; formAction?: (fd: FormData) => void | Promise<void> }) {
  return (
    <button
      type="submit"
      className={className}
      formAction={formAction}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}

export function Flash({ raw }: { raw?: string }) {
  const [msg, setMsg] = useState<{ message: string; kind: "ok" | "error"; n: number } | null>(null);
  useEffect(() => {
    if (!raw) return;
    try {
      setMsg(JSON.parse(decodeURIComponent(raw)));
    } catch {}
    document.cookie = "flash=; Max-Age=0; path=/";
    const timer = setTimeout(() => setMsg(null), 5000);
    return () => clearTimeout(timer);
  }, [raw]);
  if (!msg) return null;
  const ok = msg.kind === "ok";
  return (
    <div role="status" className={`fixed bottom-5 left-1/2 z-50 flex w-[min(92vw,32rem)] -translate-x-1/2 items-center gap-3 rounded-2xl border px-5 py-4 text-base font-semibold shadow-lg ${ok ? "border-primary/40 bg-primary-soft text-primary" : "border-danger/40 bg-danger-soft text-danger"}`}>
      {ok ? <CheckCircle2 className="h-6 w-6 shrink-0" /> : <AlertTriangle className="h-6 w-6 shrink-0" />}
      <span className="flex-1">{msg.message}</span>
      <button type="button" onClick={() => setMsg(null)} aria-label="Cerrar" className="rounded-lg p-1 hover:bg-black/5"><X className="h-5 w-5" /></button>
    </div>
  );
}

/** Selector de color con muestras grandes. */
export function ColorPicker({ name, defaultValue, swatches }: { name: string; defaultValue: string; swatches: string[] }) {
  const [value, setValue] = useState(defaultValue);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input type="hidden" name={name} value={value} />
      {swatches.map((c) => (
        <button
          key={c}
          type="button"
          onClick={() => setValue(c)}
          aria-label={`Color ${c}`}
          className={`h-8 w-8 rounded-full border-2 transition-transform ${value === c ? "scale-110 border-ink" : "border-transparent"}`}
          style={{ background: c }}
        />
      ))}
      <input type="color" value={value} onChange={(e) => setValue(e.target.value)} className="h-8 w-10 cursor-pointer rounded border border-line bg-transparent" aria-label="Otro color" />
    </div>
  );
}

/** Select que navega al cambiar (filtros). */
export function NavSelect({ options, value, param, className = "input" }: { options: { value: string; label: string }[]; value: string; param: string; className?: string }) {
  const router = useRouter();
  return (
    <select
      className={className}
      value={value}
      onChange={(e) => {
        const url = new URL(window.location.href);
        if (e.target.value) url.searchParams.set(param, e.target.value);
        else url.searchParams.delete(param);
        router.push(url.pathname + url.search);
      }}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
  );
}

/** Select que guarda solo al cambiar (dentro de un <form action>). */
export function AutoSubmitSelect({ name, defaultValue, children, className = "input input-sm", label }: { name: string; defaultValue: string | number; children: ReactNode; className?: string; label?: string }) {
  return (
    <select name={name} defaultValue={defaultValue} className={className} aria-label={label} onChange={(e) => e.currentTarget.form?.requestSubmit()}>
      {children}
    </select>
  );
}

/** Formulario de movimiento: muestra cliente o proveedor según el tipo. */
export function TypeSwitch({ defaultType, ingreso, egreso }: { defaultType: string; ingreso: ReactNode; egreso: ReactNode }) {
  const [type, setType] = useState(defaultType);
  return (
    <>
      <fieldset>
        <legend className="label">Tipo *</legend>
        <div className="grid grid-cols-2 gap-2">
          {[["egreso", "Gasto (sale dinero)"], ["ingreso", "Ingreso (entra dinero)"]].map(([v, l]) => (
            <label key={v} className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 ${type === v ? (v === "ingreso" ? "border-primary bg-primary-soft" : "border-danger bg-danger-soft") : "border-line"}`}>
              <input type="radio" name="type" value={v} checked={type === v} onChange={() => setType(v)} className="h-5 w-5 accent-[var(--primary)]" /> {l}
            </label>
          ))}
        </div>
      </fieldset>
      {type === "ingreso" ? ingreso : egreso}
    </>
  );
}
