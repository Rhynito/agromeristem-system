"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Field } from "@/components/ui";
import { SubmitButton } from "@/components/client";
import { saveOrden } from "../actions";

type Opt = { id: number; name: string };
type Tipo = Opt & { unit: string; defaultPrice: number };
type Orden = { id: number; clienteId: number; tipoTrabajoId: number; maquinaId: number | null; date: string; dueDate: string | null; quantity: number; unitPrice: number; place: string | null; notes: string | null };

export function OrderForm({ clientes, tipos, maquinas, special, today, o }: { clientes: Opt[]; tipos: Tipo[]; maquinas: Opt[]; special: Record<string, number>; today: string; o?: Orden }) {
  const [cliente, setCliente] = useState(o ? String(o.clienteId) : "");
  const [tipo, setTipo] = useState(o ? String(o.tipoTrabajoId) : "");
  const [qty, setQty] = useState(o ? String(o.quantity) : "1");
  const [price, setPrice] = useState(o ? String(o.unitPrice) : "");
  const t = tipos.find((x) => String(x.id) === tipo);
  const suggested = useMemo(() => {
    if (!t) return null;
    const sp = special[`${cliente}_${tipo}`];
    return sp !== undefined ? { price: sp, special: true } : { price: t.defaultPrice, special: false };
  }, [cliente, tipo, t, special]);
  const effective = price !== "" ? Number(price.replace(",", ".")) : suggested?.price ?? 0;
  const total = (Number(qty.replace(",", ".")) || 0) * (effective || 0);
  const units: Record<string, string> = { hora: "horas", dia: "días", viaje: "viajes", m3: "m³", unidad: "unidades" };

  return (
    <form action={saveOrden} className="space-y-4" key={o?.id ?? "n"}>
      {o && <input type="hidden" name="id" value={o.id} />}
      <Field label="Cliente *">
        <select className="input" name="clienteId" required value={cliente} onChange={(e) => { setCliente(e.target.value); if (!o) setPrice(""); }}>
          <option value="">— Elegir —</option>{clientes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </Field>
      <Field label="Tipo de trabajo *">
        <select className="input" name="tipoTrabajoId" required value={tipo} onChange={(e) => { setTipo(e.target.value); if (!o) setPrice(""); }}>
          <option value="">— Elegir —</option>{tipos.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={`Cantidad${t ? ` (${units[t.unit] ?? t.unit})` : ""}`}><input className="input" name="quantity" inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} /></Field>
        <Field label="Precio unitario ($)"><input className="input" name="unitPrice" inputMode="decimal" value={price} placeholder={suggested ? String(suggested.price) : ""} onChange={(e) => setPrice(e.target.value)} /></Field>
      </div>
      {suggested && (
        <p className={`rounded-xl px-3 py-2 text-sm ${suggested.special ? "bg-accent-soft text-accent-ink" : "bg-surface-2 text-muted"}`}>
          {suggested.special ? "⭐ Este cliente tiene precio especial: " : "Precio normal: "}<b>${suggested.price.toFixed(2)}</b>. Escribe otro precio solo si quieres cambiarlo.
        </p>
      )}
      <Field label="Máquina">
        <select className="input" name="maquinaId" defaultValue={o?.maquinaId ?? ""}><option value="">— Sin asignar —</option>{maquinas.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Fecha *"><input type="date" className="input" name="date" defaultValue={o?.date ?? today} required /></Field>
        <Field label="Entregar hasta"><input type="date" className="input" name="dueDate" defaultValue={o?.dueDate ?? ""} /></Field>
      </div>
      <Field label="Lugar"><input className="input" name="place" defaultValue={o?.place ?? ""} /></Field>
      <Field label="Notas"><textarea className="input min-h-16" name="notes" defaultValue={o?.notes ?? ""} /></Field>
      <div className="rounded-xl bg-primary-soft px-4 py-3 text-lg font-bold text-primary">Total: ${total.toFixed(2)}</div>
      <div className="flex gap-2"><SubmitButton>{o ? "Guardar cambios" : "Crear orden"}</SubmitButton>{o && <Link href="?" className="btn btn-secondary">Cancelar</Link>}</div>
    </form>
  );
}
