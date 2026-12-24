"use client";
import { useState } from "react";
import { Field, SWATCHES } from "@/components/ui";
import { ColorPicker, SubmitButton } from "@/components/client";
import { saveMaquina } from "./actions";

type Maq = { id: number; name: string; kind: string; ownership: string; proveedorId: number | null; brandModel: string | null; serial: string | null; hourlyCost: number | null; operator: string | null; color: string; notes: string | null; active: boolean };

export function MaquinaForm({ m, proveedores }: { m?: Maq; proveedores: { id: number; name: string }[] }) {
  const [own, setOwn] = useState(m?.ownership ?? "propia");
  return (
    <form action={saveMaquina} className="grid gap-4 sm:grid-cols-2">
      {m && <input type="hidden" name="id" value={m.id} />}
      <Field label="Nombre *" hint="Para reconocerla fácil. Ej. Excavadora CAT amarilla"><input className="input" name="name" defaultValue={m?.name} required /></Field>
      <Field label="Tipo de máquina"><input className="input" name="kind" list="tipos-maq" defaultValue={m?.kind ?? "Excavadora"} />
        <datalist id="tipos-maq"><option value="Excavadora" /><option value="Retroexcavadora" /><option value="Tractor" /><option value="Volqueta" /><option value="Rodillo" /><option value="Motoniveladora" /></datalist>
      </Field>
      <fieldset className="sm:col-span-2">
        <legend className="label">¿Es nuestra o alquilada?</legend>
        <div className="grid grid-cols-2 gap-2 sm:max-w-md">
          {[["propia", "Propia"], ["alquilada", "Alquilada"]].map(([v, l]) => (
            <label key={v} className="flex cursor-pointer items-center gap-2 rounded-xl border border-line px-3 py-2.5 has-[:checked]:border-primary has-[:checked]:bg-primary-soft">
              <input type="radio" name="ownership" value={v} checked={own === v} onChange={() => setOwn(v)} className="h-5 w-5 accent-[var(--primary)]" /> {l}
            </label>
          ))}
        </div>
      </fieldset>
      {own === "alquilada" && (
        <>
          <Field label="Proveedor (dueño)">
            <select className="input" name="proveedorId" defaultValue={m?.proveedorId ?? ""}>
              <option value="">— Elegir —</option>
              {proveedores.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
          <Field label="Costo de alquiler por hora ($)"><input className="input" name="hourlyCost" inputMode="decimal" defaultValue={m?.hourlyCost ?? ""} /></Field>
        </>
      )}
      <Field label="Marca y modelo"><input className="input" name="brandModel" defaultValue={m?.brandModel ?? ""} /></Field>
      <Field label="Serie o placa"><input className="input" name="serial" defaultValue={m?.serial ?? ""} /></Field>
      <Field label="Operador habitual"><input className="input" name="operator" defaultValue={m?.operator ?? ""} /></Field>
      <div><span className="label">Color</span><ColorPicker name="color" defaultValue={m?.color ?? "#f2c230"} swatches={SWATCHES} /></div>
      <Field label="Notas" className="sm:col-span-2"><textarea className="input min-h-16" name="notes" defaultValue={m?.notes ?? ""} /></Field>
      {m && <label className="flex items-center gap-3"><input type="checkbox" name="active" defaultChecked={m.active} className="h-5 w-5 accent-[var(--primary)]" /> En uso (activa)</label>}
      <div className="sm:col-span-2"><SubmitButton>{m ? "Guardar cambios" : "Agregar máquina"}</SubmitButton></div>
    </form>
  );
}
