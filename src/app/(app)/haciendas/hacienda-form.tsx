import { Field, SWATCHES } from "@/components/ui";
import { ColorPicker, SubmitButton } from "@/components/client";
import { saveHacienda } from "./actions";

type H = { id: number; name: string; location: string | null; hectares: number | null; color: string; notes: string | null };

export function HaciendaForm({ h }: { h?: H }) {
  return (
    <form action={saveHacienda} className="grid gap-4 sm:grid-cols-2">
      {h && <input type="hidden" name="id" value={h.id} />}
      <Field label="Nombre de la hacienda *"><input className="input" name="name" defaultValue={h?.name} required /></Field>
      <Field label="Ubicación"><input className="input" name="location" defaultValue={h?.location ?? ""} placeholder="Ej. Vía a Naranjal km 12" /></Field>
      <Field label="Hectáreas"><input className="input" name="hectares" inputMode="decimal" defaultValue={h?.hectares ?? ""} /></Field>
      <div><span className="label">Color para identificarla</span><ColorPicker name="color" defaultValue={h?.color ?? "#2e7d32"} swatches={SWATCHES} /></div>
      <Field label="Notas" className="sm:col-span-2"><textarea className="input min-h-20" name="notes" defaultValue={h?.notes ?? ""} /></Field>
      <div className="sm:col-span-2"><SubmitButton>{h ? "Guardar cambios" : "Crear hacienda"}</SubmitButton></div>
    </form>
  );
}
