"use server";
import crypto from "node:crypto";
import { redirect } from "next/navigation";
import { eq, inArray, sql } from "drizzle-orm";
import { db, t } from "@/db";
import { requireUser } from "@/lib/auth";
import { flash } from "@/lib/flash";
import { intOrNull, num, str, strOrNull, bool } from "@/lib/form";
import { isValidDate } from "@/lib/dates";
import { saveUpload } from "@/lib/storage";
import { parseSriTxt, parseSriXml, type Comprobante } from "@/lib/sri";

export async function saveMovimiento(fd: FormData) {
  const user = await requireUser();
  const id = intOrNull(fd, "id");
  const type = str(fd, "type") === "ingreso" ? "ingreso" : "egreso";
  const amount = Math.abs(num(fd, "amount"));
  const date = str(fd, "date");
  const description = str(fd, "description");
  if (!amount || !isValidDate(date) || !description) return flash("Fecha, monto y descripción son obligatorios.", "error");
  let archivoId: number | null = null;
  try { archivoId = await saveUpload(fd.get("archivo"), user.id); } catch (e) { return flash((e as Error).message, "error"); }
  const v = {
    type, amount, date, description,
    categoriaId: intOrNull(fd, "categoriaId"),
    clienteId: type === "ingreso" ? intOrNull(fd, "clienteId") : null,
    proveedorId: type === "egreso" ? intOrNull(fd, "proveedorId") : null,
    haciendaId: intOrNull(fd, "haciendaId"),
  };
  if (id) await db.update(t.movimientos).set(archivoId ? { ...v, archivoId } : v).where(eq(t.movimientos.id, id));
  else await db.insert(t.movimientos).values({ ...v, archivoId, source: "manual" });
  await flash(id ? "Movimiento actualizado." : type === "ingreso" ? "Ingreso registrado." : "Gasto registrado.");
  redirect(str(fd, "back") || "/finanzas/movimientos");
}

export async function deleteMovimiento(fd: FormData) {
  await requireUser();
  const id = intOrNull(fd, "id");
  if (!id) return;
  await db.update(t.facturas).set({ movimientoId: null }).where(eq(t.facturas.movimientoId, id));
  await db.update(t.ordenesTrabajo).set({ movimientoId: null, status: "terminada" }).where(eq(t.ordenesTrabajo.movimientoId, id));
  await db.delete(t.movimientos).where(eq(t.movimientos.id, id));
  await flash("Movimiento eliminado.");
  redirect(str(fd, "back") || "/finanzas/movimientos");
}

export async function setMovimientoCategoria(fd: FormData) {
  await requireUser();
  const id = intOrNull(fd, "id");
  if (!id) return;
  await db.update(t.movimientos).set({ categoriaId: intOrNull(fd, "categoriaId") }).where(eq(t.movimientos.id, id));
  await flash("Categoría asignada.");
}

/* ---------- Importación SRI ---------- */
async function storeComprobantes(list: Comprobante[], opts: { createMovements: boolean; archivoIds?: Map<string, number> }) {
  const ourRuc = (process.env.COMPANY_RUC ?? "").trim();
  const existing = list.length
    ? new Set((await db.select({ c: t.facturas.claveAcceso }).from(t.facturas).where(inArray(t.facturas.claveAcceso, list.map((c) => c.claveAcceso)))).map((r) => r.c))
    : new Set<string>();
  const [catCompras] = await db.select().from(t.categorias).where(eq(t.categorias.name, "Compras e insumos"));
  const [catVentas] = await db.select().from(t.categorias).where(eq(t.categorias.name, "Venta de plantas"));
  let added = 0;
  for (const c of list) {
    if (!c.claveAcceso || existing.has(c.claveAcceso) || !c.issueDate) continue;
    existing.add(c.claveAcceso);
    const emitida = ourRuc !== "" && c.issuerRuc === ourRuc;
    let proveedorId: number | null = null;
    let clienteId: number | null = null;
    if (emitida && c.buyerId) {
      const [cl] = await db.select().from(t.clientes).where(eq(t.clientes.ruc, c.buyerId));
      clienteId = cl?.id ?? (await db.insert(t.clientes).values({ name: c.buyerName || c.buyerId, ruc: c.buyerId }).$returningId())[0].id;
    } else if (!emitida) {
      const [pr] = await db.select().from(t.proveedores).where(eq(t.proveedores.ruc, c.issuerRuc));
      proveedorId = pr?.id ?? (await db.insert(t.proveedores).values({ name: c.issuerName || c.issuerRuc, ruc: c.issuerRuc, notes: "Creado al importar facturas del SRI" }).$returningId())[0].id;
    }
    const credit = c.docType === "Nota de crédito";
    const retencion = c.docType === "Retención";
    let movimientoId: number | null = null;
    const archivoId = opts.archivoIds?.get(c.claveAcceso) ?? null;
    if (opts.createMovements && !retencion && c.total > 0) {
      const type = emitida !== credit ? "ingreso" : "egreso";
      const [r] = await db.insert(t.movimientos).values({
        date: c.issueDate, type, amount: c.total,
        categoriaId: (type === "ingreso" ? catVentas?.id : catCompras?.id) ?? null,
        description: `${c.docType} ${c.number ?? ""} – ${emitida ? c.buyerName ?? c.buyerId : c.issuerName}`.slice(0, 255),
        proveedorId, clienteId, source: "sri", reference: `sri:${c.claveAcceso}`, archivoId,
      }).onDuplicateKeyUpdate({ set: { id: sql`id` } }).$returningId();
      movimientoId = r?.id ?? null;
    }
    await db.insert(t.facturas).values({
      claveAcceso: c.claveAcceso, docType: c.docType, number: c.number, issueDate: c.issueDate,
      issuerRuc: c.issuerRuc, issuerName: c.issuerName || c.issuerRuc, subtotal: c.subtotal, iva: c.iva, total: c.total,
      direction: emitida ? "emitida" : "recibida", proveedorId, clienteId, movimientoId, archivoId,
    });
    added++;
  }
  return added;
}

export async function importSri(fd: FormData) {
  const user = await requireUser();
  const files = fd.getAll("files").filter((f): f is File => typeof f !== "string" && f.size > 0);
  if (!files.length) return flash("Elige uno o más archivos XML o el TXT del SRI.", "error");
  const comprobantes: Comprobante[] = [];
  const archivoIds = new Map<string, number>();
  const errors: string[] = [];
  for (const f of files) {
    const text = await f.text();
    try {
      if (/\.txt$/i.test(f.name) || /RUC_EMISOR/.test(text.slice(0, 2000))) comprobantes.push(...parseSriTxt(text));
      else {
        const c = parseSriXml(text);
        comprobantes.push(c);
        if (bool(fd, "keepXml")) archivoIds.set(c.claveAcceso, (await saveUpload(f, user.id))!);
      }
    } catch (e) {
      errors.push(`${f.name}: ${(e as Error).message}`);
    }
  }
  const added = await storeComprobantes(comprobantes, { createMovements: bool(fd, "createMovements"), archivoIds });
  const skipped = comprobantes.length - added;
  await flash(`Se importaron ${added} comprobante(s).${skipped ? ` ${skipped} ya existían.` : ""}${errors.length ? ` ${errors.length} archivo(s) no se pudieron leer.` : ""}`, added || !errors.length ? "ok" : "error");
  redirect("/finanzas/facturas");
}

/* ---------- Importación de banco ---------- */
export type BankRow = { date: string; description: string; amount: number; reference?: string };

export async function importBank(rows: BankRow[], accountLabel: string): Promise<{ added: number; skipped: number }> {
  await requireUser();
  const seen = new Map<string, number>();
  const values = rows
    .filter((r) => isValidDate(r.date) && Number.isFinite(r.amount) && r.amount !== 0)
    .map((r) => {
      const base = `${accountLabel}|${r.date}|${r.amount.toFixed(2)}|${r.description.trim().toLowerCase()}|${r.reference ?? ""}`;
      const k = (seen.get(base) ?? 0) + 1;
      seen.set(base, k);
      const hash = crypto.createHash("sha1").update(`${base}|${k}`).digest("hex").slice(0, 32);
      return {
        date: r.date, type: r.amount > 0 ? "ingreso" : "egreso", amount: Math.abs(Math.round(r.amount * 100) / 100),
        description: (r.description || "Movimiento bancario").slice(0, 255), source: "banco", reference: `banco:${hash}`,
      };
    });
  if (!values.length) return { added: 0, skipped: rows.length };
  const refs = values.map((v) => v.reference);
  const before = new Set((await db.select({ r: t.movimientos.reference }).from(t.movimientos).where(inArray(t.movimientos.reference, refs))).map((x) => x.r));
  const fresh = values.filter((v) => !before.has(v.reference));
  for (let i = 0; i < fresh.length; i += 200) await db.insert(t.movimientos).values(fresh.slice(i, i + 200));
  await flash(`Se importaron ${fresh.length} movimiento(s) del banco.${values.length - fresh.length ? ` ${values.length - fresh.length} ya estaban.` : ""}`);
  return { added: fresh.length, skipped: rows.length - fresh.length };
}
