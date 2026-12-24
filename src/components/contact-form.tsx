import Link from "next/link";
import { Field } from "./ui";
import { SubmitButton } from "./client";

export const PROVIDER_CATEGORIES = [
  ["maquinaria", "Alquiler de maquinaria"], ["insumos", "Insumos y fundas"], ["combustible", "Combustible"],
  ["servicios", "Servicios"], ["laboratorio", "Laboratorio / plantas"], ["otros", "Otros"],
] as const;
export const categoryLabel = (k: string) => PROVIDER_CATEGORIES.find((c) => c[0] === k)?.[1] ?? k;

type C = { id: number; name: string; ruc: string | null; phone: string | null; email: string | null; address: string | null; notes: string | null; active: boolean; category?: string };

export function ContactForm({ action, c, kind }: { action: (fd: FormData) => Promise<void>; c?: C; kind: "cliente" | "proveedor" }) {
  return (
    <form action={action} className="space-y-4" key={c?.id ?? "n"}>
      {c && <input type="hidden" name="id" value={c.id} />}
      <Field label="Nombre o razón social *"><input className="input" name="name" defaultValue={c?.name} required /></Field>
      <Field label="RUC o cédula"><input className="input" name="ruc" inputMode="numeric" defaultValue={c?.ruc ?? ""} /></Field>
      {kind === "proveedor" && (
        <Field label="¿Qué nos vende?">
          <select className="input" name="category" defaultValue={c?.category ?? "otros"}>
            {PROVIDER_CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </Field>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Teléfono"><input className="input" name="phone" inputMode="tel" defaultValue={c?.phone ?? ""} /></Field>
        <Field label="Correo"><input className="input" type="email" name="email" defaultValue={c?.email ?? ""} /></Field>
      </div>
      <Field label="Dirección"><input className="input" name="address" defaultValue={c?.address ?? ""} /></Field>
      <Field label="Notas"><textarea className="input min-h-16" name="notes" defaultValue={c?.notes ?? ""} /></Field>
      {c && <label className="flex items-center gap-3"><input type="checkbox" name="active" defaultChecked={c.active} className="h-5 w-5 accent-[var(--primary)]" /> Activo</label>}
      <div className="flex gap-2"><SubmitButton>{c ? "Guardar" : "Agregar"}</SubmitButton>{c && <Link href="?" className="btn btn-secondary">Cancelar</Link>}</div>
    </form>
  );
}
