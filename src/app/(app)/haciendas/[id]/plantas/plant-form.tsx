"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { PackageOpen, PencilLine } from "lucide-react";
import { SubmitButton } from "@/components/client";
import { savePlantMovimiento } from "../../actions";

type Lot = { variety: string; lot: string | null; stock: number; enferma: number; mutacion: number };
type Editing = { id: number; type: string; date: string; variety: string; lot: string | null; quantity: number; party: string | null; description: string | null };

const fmt = (n: number) => new Intl.NumberFormat("es-EC").format(n);
const keyOf = (variety: string, lot: string | null) => `${variety.trim().toLowerCase()}|${(lot ?? "").trim().toLowerCase()}`;

const PARTY_LABEL: Record<string, string> = { entrada: "Origen", salida: "Cliente o destino" };
const DESC_HINT: Record<string, string> = {
  enferma: "Describe el problema: síntomas, hojas, color, manchas…",
  mutacion: "Describe la mutación: forma, color, tamaño…",
  descarte: "¿Por qué se botaron? (muertas, dañadas…)",
};

export function PlantForm({ haciendaId, types, lots, varieties, editing, defaultType, today }: {
  haciendaId: number;
  types: { key: string; label: string }[];
  lots: Lot[];
  varieties: string[];
  editing?: Editing;
  defaultType: string;
  today: string;
}) {
  const [type, setType] = useState(defaultType);
  const fromStock = type !== "entrada";
  const editingKey = editing ? keyOf(editing.variety, editing.lot) : "";
  // Al editar, la cantidad del propio registro vuelve a estar disponible (ya viene descontada).
  const options = useMemo(() => {
    const list = lots.map((l) => ({ ...l, key: keyOf(l.variety, l.lot) }));
    if (editing && editing.type !== "entrada" && !list.some((l) => l.key === editingKey))
      list.push({ variety: editing.variety, lot: editing.lot, stock: 0, enferma: 0, mutacion: 0, key: editingKey });
    return list;
  }, [lots, editing, editingKey]);
  const [picked, setPicked] = useState(editing && editing.type !== "entrada" ? editingKey : options.length === 1 ? options[0].key : "");
  const [manual, setManual] = useState(false);
  const [qty, setQty] = useState(editing ? String(editing.quantity) : "");
  const lot = options.find((o) => o.key === picked);
  const reduces = type === "salida" || type === "descarte";
  const max = lot?.stock;
  const over = reduces && max != null && Number(qty) > max;
  const useList = fromStock && !manual;

  return (
    <form action={savePlantMovimiento} encType="multipart/form-data" className="space-y-4">
      <input type="hidden" name="haciendaId" value={haciendaId} />
      {editing && <input type="hidden" name="id" value={editing.id} />}

      <fieldset>
        <legend className="label">¿Qué pasó? *</legend>
        <div className="grid gap-2">
          {types.map((p) => (
            <label key={p.key} className="flex cursor-pointer items-center gap-3 rounded-xl border border-line px-3 py-2.5 text-base has-[:checked]:border-primary has-[:checked]:bg-primary-soft">
              <input type="radio" name="type" value={p.key} checked={type === p.key} onChange={() => setType(p.key)} className="h-5 w-5 accent-[var(--primary)]" />
              {p.label}
            </label>
          ))}
        </div>
      </fieldset>

      {useList ? (
        <fieldset>
          <legend className="label">¿De cuáles plantas? *</legend>
          {options.length === 0 ? (
            <p className="flex items-start gap-2 rounded-xl bg-surface-2 px-4 py-3 text-base text-muted">
              <PackageOpen className="mt-0.5 h-5 w-5 shrink-0" />No hay plantas en inventario en esta hacienda. Registra primero una entrada.
            </p>
          ) : (
            <div className="grid max-h-72 gap-2 overflow-y-auto pr-1">
              {options.map((o) => (
                <label key={o.key} className="flex cursor-pointer items-center gap-3 rounded-xl border border-line px-3 py-2.5 has-[:checked]:border-primary has-[:checked]:bg-primary-soft">
                  <input type="radio" name="pick" checked={picked === o.key} onChange={() => setPicked(o.key)} className="h-5 w-5 accent-[var(--primary)]" required />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base font-semibold">{o.variety}</span>
                    <span className="block text-sm text-muted">{o.lot ? `Lote ${o.lot}` : "Sin lote"}</span>
                  </span>
                  <span className="text-right">
                    <span className="block text-base font-bold tabular-nums">{fmt(o.stock)}</span>
                    <span className="block text-xs text-muted">en inventario</span>
                  </span>
                </label>
              ))}
            </div>
          )}
          {lot && <><input type="hidden" name="variety" value={lot.variety} /><input type="hidden" name="lot" value={lot.lot ?? ""} /></>}
          <button type="button" onClick={() => setManual(true)} className="mt-2 flex items-center gap-1 text-left text-sm font-semibold text-primary hover:underline">
            <PencilLine className="h-4 w-4" /> No está en la lista, escribir a mano
          </button>
        </fieldset>
      ) : (
        <>
          <label className="block">
            <span className="label">Variedad *</span>
            <input name="variety" className="input" list="variedades" defaultValue={editing?.variety ?? ""} placeholder="Ej. Williams, Gran Enano" required />
            <datalist id="variedades">{varieties.map((v) => <option key={v} value={v} />)}</datalist>
          </label>
          <label className="block">
            <span className="label">Lote</span>
            <input name="lot" className="input" defaultValue={editing?.lot ?? ""} />
          </label>
          {fromStock && (
            <button type="button" onClick={() => setManual(false)} className="text-sm font-semibold text-primary hover:underline">← Elegir de las plantas en inventario</button>
          )}
        </>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
        <label className="block">
          <span className="label">Cantidad de plantas *</span>
          <input name="quantity" className={`input text-lg ${over ? "border-danger" : ""}`} inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value.replace(/[^\d]/g, ""))} required />
          {useList && reduces && max != null && (
            <span className={`mt-1 flex items-center gap-2 text-sm ${over ? "font-semibold text-danger" : "text-muted"}`}>
              {over ? `Solo hay ${fmt(max)}` : `Máximo ${fmt(max)}`}
              {!over && <button type="button" className="font-semibold text-primary hover:underline" onClick={() => setQty(String(max))}>Todas</button>}
            </span>
          )}
        </label>
        <label className="block">
          <span className="label">Fecha *</span>
          <input type="date" name="date" className="input" defaultValue={editing?.date ?? today} required />
        </label>
      </div>

      {PARTY_LABEL[type] && (
        <label className="block">
          <span className="label">{PARTY_LABEL[type]}</span>
          <input name="party" className="input" defaultValue={editing?.party ?? ""} placeholder={type === "entrada" ? "Laboratorio, vivero…" : "Cliente, finca…"} />
        </label>
      )}
      {type !== "entrada" && type !== "salida" ? (
        <label className="block">
          <span className="label">Descripción</span>
          <textarea name="description" className="input min-h-24" defaultValue={editing?.description ?? ""} placeholder={DESC_HINT[type]} />
        </label>
      ) : (
        <details className="text-base">
          <summary className="cursor-pointer font-semibold text-primary">Agregar nota (opcional)</summary>
          <textarea name="description" className="input mt-2 min-h-20" defaultValue={editing?.description ?? ""} />
        </details>
      )}
      <label className="block">
        <span className="label">Foto o archivo (opcional)</span>
        <input type="file" name="archivo" className="input" accept="image/*,application/pdf" />
      </label>
      <div className="flex gap-2">
        <SubmitButton>{editing ? "Guardar cambios" : "Guardar registro"}</SubmitButton>
        {editing && <Link href="?" className="btn btn-secondary">Cancelar</Link>}
      </div>
    </form>
  );
}
