"use server";
import { redirect } from "next/navigation";
import { and, between, eq } from "drizzle-orm";
import { db, t } from "@/db";
import { requireUser } from "@/lib/auth";
import { flash } from "@/lib/flash";
import { bool, intOrNull, num, numOrNull, round2, str, strOrNull } from "@/lib/form";
import { addDays, isValidDate, weekDays } from "@/lib/dates";
import { saveUpload } from "@/lib/storage";
import { payrollForWeek, plantLots } from "@/lib/queries/haciendas";

/* ---------- Haciendas ---------- */
export async function saveHacienda(fd: FormData) {
  await requireUser();
  const id = intOrNull(fd, "id");
  const values = {
    name: str(fd, "name"),
    location: strOrNull(fd, "location"),
    hectares: numOrNull(fd, "hectares"),
    color: str(fd, "color") || "#2e7d32",
    notes: strOrNull(fd, "notes"),
    payDay: (() => { const d = intOrNull(fd, "payDay"); return d != null && d >= 0 && d <= 6 ? d : null; })(),
  };
  if (!values.name) return flash("Escribe el nombre de la hacienda.", "error");
  if (id) {
    await db.update(t.haciendas).set(values).where(eq(t.haciendas.id, id));
    await flash("Hacienda actualizada.");
    redirect(`/haciendas/${id}`);
  }
  const [r] = await db.insert(t.haciendas).values(values).$returningId();
  await flash("Hacienda creada. Ahora agrega a su personal.");
  redirect(`/haciendas/${r.id}/personal`);
}

export async function archiveHacienda(fd: FormData) {
  await requireUser();
  const id = intOrNull(fd, "id");
  if (!id) return;
  await db.update(t.haciendas).set({ active: false }).where(eq(t.haciendas.id, id));
  await flash("Hacienda archivada. Sus datos se conservan y puedes restaurarla desde Haciendas.");
  redirect("/haciendas");
}

export async function restoreHacienda(fd: FormData) {
  await requireUser();
  const id = intOrNull(fd, "id");
  if (!id) return;
  await db.update(t.haciendas).set({ active: true }).where(eq(t.haciendas.id, id));
  await flash("Hacienda restaurada.");
  redirect(`/haciendas/${id}`);
}

/**
 * Borra la hacienda y todo lo suyo: personal, asistencia, nómina, plantas y los egresos de nómina
 * que se pasaron a Finanzas. Otros movimientos y eventos se conservan, solo pierden el vínculo.
 * Para evitar accidentes hay que escribir el nombre exacto.
 */
export async function deleteHacienda(fd: FormData) {
  await requireUser();
  const id = intOrNull(fd, "id");
  if (!id) return;
  const [h] = await db.select().from(t.haciendas).where(eq(t.haciendas.id, id));
  if (!h) return flash("La hacienda ya no existe.", "error");
  if (str(fd, "confirmName").toLowerCase() !== h.name.trim().toLowerCase())
    return flash(`Para eliminar, escribe exactamente el nombre: ${h.name}`, "error");
  await db.transaction(async (tx) => {
    await tx.delete(t.asistencias).where(eq(t.asistencias.haciendaId, id));
    await tx.delete(t.pagosNomina).where(eq(t.pagosNomina.haciendaId, id));
    await tx.delete(t.plantMovimientos).where(eq(t.plantMovimientos.haciendaId, id));
    await tx.delete(t.trabajadores).where(eq(t.trabajadores.haciendaId, id));
    await tx.delete(t.movimientos).where(and(eq(t.movimientos.haciendaId, id), eq(t.movimientos.source, "nomina")));
    await tx.update(t.movimientos).set({ haciendaId: null }).where(eq(t.movimientos.haciendaId, id));
    await tx.update(t.eventos).set({ haciendaId: null }).where(eq(t.eventos.haciendaId, id));
    await tx.delete(t.haciendas).where(eq(t.haciendas.id, id));
  });
  await flash(`Hacienda "${h.name}" eliminada con todos sus datos.`);
  redirect("/haciendas");
}

/* ---------- Personal ---------- */
export async function saveTrabajador(fd: FormData) {
  await requireUser();
  const id = intOrNull(fd, "id");
  const haciendaId = intOrNull(fd, "haciendaId");
  if (!haciendaId) return;
  const values = {
    haciendaId,
    name: str(fd, "name"),
    cedula: strOrNull(fd, "cedula"),
    phone: strOrNull(fd, "phone"),
    defaultLaborId: intOrNull(fd, "defaultLaborId"),
    customRate: numOrNull(fd, "customRate"),
    notes: strOrNull(fd, "notes"),
    active: id ? bool(fd, "active") : true,
  };
  if (!values.name) return flash("Escribe el nombre del trabajador.", "error");
  if (id) await db.update(t.trabajadores).set(values).where(eq(t.trabajadores.id, id));
  else await db.insert(t.trabajadores).values(values);
  await flash(id ? "Trabajador actualizado." : "Trabajador agregado.");
  redirect(`/haciendas/${haciendaId}/personal`);
}

/* ---------- Asistencia semanal ---------- */
export async function saveAsistencia(fd: FormData) {
  await requireUser();
  const haciendaId = intOrNull(fd, "haciendaId");
  const week = str(fd, "week");
  if (!haciendaId || !isValidDate(week)) return;
  const days = weekDays(week);
  const [workers, labores] = await Promise.all([
    db.select().from(t.trabajadores).where(eq(t.trabajadores.haciendaId, haciendaId)),
    db.select().from(t.labores),
  ]);
  const laborMap = new Map(labores.map((l) => [l.id, l]));
  const rows: (typeof t.asistencias.$inferInsert)[] = [];
  for (const w of workers) {
    for (const d of days) {
      const laborId = intOrNull(fd, `l_${w.id}_${d}`);
      if (!laborId) continue;
      const labor = laborMap.get(laborId);
      if (!labor) continue;
      const qty = num(fd, `q_${w.id}_${d}`, labor.defaultQty);
      if (qty <= 0) continue;
      const rate = w.customRate != null && w.defaultLaborId === laborId ? w.customRate : labor.rate;
      rows.push({ trabajadorId: w.id, haciendaId, date: d, laborId, payType: labor.payType, quantity: qty, rate });
    }
  }
  await db.transaction(async (tx) => {
    await tx.delete(t.asistencias).where(and(eq(t.asistencias.haciendaId, haciendaId), between(t.asistencias.date, days[0], days[6])));
    if (rows.length) await tx.insert(t.asistencias).values(rows);
  });
  await flash(`Asistencia guardada: ${rows.length} jornadas.`);
  redirect(`/haciendas/${haciendaId}/asistencia?semana=${week}`);
}

export async function copyPreviousWeek(fd: FormData) {
  await requireUser();
  const haciendaId = intOrNull(fd, "haciendaId");
  const week = str(fd, "week");
  if (!haciendaId || !isValidDate(week)) return;
  const prev = addDays(week, -7);
  const old = await db.select().from(t.asistencias).where(and(eq(t.asistencias.haciendaId, haciendaId), between(t.asistencias.date, prev, addDays(prev, 6))));
  if (!old.length) return flash("La semana anterior no tiene asistencia registrada.", "error");
  await db.transaction(async (tx) => {
    await tx.delete(t.asistencias).where(and(eq(t.asistencias.haciendaId, haciendaId), between(t.asistencias.date, week, addDays(week, 6))));
    await tx.insert(t.asistencias).values(old.map(({ id: _id, ...r }) => ({ ...r, date: addDays(r.date, 7) })));
  });
  await flash("Se copió la asistencia de la semana anterior. Revisa y corrige si hace falta.");
  redirect(`/haciendas/${haciendaId}/asistencia?semana=${week}`);
}

/* ---------- Nómina ---------- */
export async function saveNomina(fd: FormData) {
  const user = await requireUser();
  const haciendaId = intOrNull(fd, "haciendaId");
  const week = str(fd, "week");
  if (!haciendaId || !isValidDate(week)) return;
  const payroll = await payrollForWeek(haciendaId, week);
  let archivoId: number | null = null;
  try {
    archivoId = await saveUpload(fd.get("comprobante"), user.id);
  } catch (e) {
    return flash((e as Error).message, "error");
  }
  const paidAt = str(fd, "paidAt") || addDays(week, 6);
  const method = strOrNull(fd, "method");
  for (const line of payroll.lines) {
    const tid = line.trabajador.id;
    const extra = num(fd, `extra_${tid}`);
    const discount = num(fd, `discount_${tid}`);
    const paid = bool(fd, `paid_${tid}`);
    const total = round2(line.base + extra - discount);
    const values = {
      haciendaId, trabajadorId: tid, weekStart: week, base: line.base, extra, discount, total, paid,
      paidAt: paid ? line.pago?.paidAt ?? paidAt : null,
      method: paid ? line.pago?.method ?? method : null,
      notes: strOrNull(fd, `notes_${tid}`),
      archivoId: paid && archivoId ? archivoId : line.pago?.archivoId ?? null,
    };
    if (line.pago) await db.update(t.pagosNomina).set(values).where(eq(t.pagosNomina.id, line.pago.id));
    else await db.insert(t.pagosNomina).values(values);
  }

  // Registrar el total pagado como egreso en Finanzas (uno por hacienda y semana).
  if (bool(fd, "toFinance")) {
    const fresh = await payrollForWeek(haciendaId, week);
    const reference = `nomina:${haciendaId}:${week}`;
    const [cat] = await db.select().from(t.categorias).where(and(eq(t.categorias.name, "Nómina"), eq(t.categorias.type, "egreso")));
    const [h] = await db.select().from(t.haciendas).where(eq(t.haciendas.id, haciendaId));
    const values = {
      date: paidAt, type: "egreso", amount: round2(fresh.paid), categoriaId: cat?.id ?? null, haciendaId,
      description: `Nómina ${h?.name ?? ""} semana del ${week}`, source: "nomina", reference, archivoId,
    };
    const [existing] = await db.select().from(t.movimientos).where(eq(t.movimientos.reference, reference));
    if (fresh.paid <= 0) {
      if (existing) await db.delete(t.movimientos).where(eq(t.movimientos.id, existing.id));
    } else if (existing) {
      await db.update(t.movimientos).set({ ...values, archivoId: archivoId ?? existing.archivoId }).where(eq(t.movimientos.id, existing.id));
    } else await db.insert(t.movimientos).values(values);
  }
  await flash("Nómina guardada.");
  redirect(`/haciendas/${haciendaId}/nomina?semana=${week}`);
}

/* ---------- Plantas ---------- */
export async function savePlantMovimiento(fd: FormData) {
  const user = await requireUser();
  const haciendaId = intOrNull(fd, "haciendaId");
  const id = intOrNull(fd, "id");
  if (!haciendaId) return;
  const type = str(fd, "type");
  const quantity = Math.trunc(num(fd, "quantity"));
  const date = str(fd, "date");
  const variety = str(fd, "variety");
  if (!["entrada", "salida", "descarte", "enferma", "mutacion"].includes(type) || quantity <= 0 || !isValidDate(date) || !variety)
    return flash("Revisa: tipo, fecha, variedad y cantidad son obligatorios.", "error");
  if (type === "salida" || type === "descarte") {
    const lot = strOrNull(fd, "lot");
    const k = (v: string, l: string | null) => `${v.trim().toLowerCase()}|${(l ?? "").trim().toLowerCase()}`;
    const available = (await plantLots(haciendaId, id ?? undefined)).find((l) => k(l.variety, l.lot) === k(variety, lot))?.stock ?? 0;
    if (quantity > available)
      return flash(available > 0 ? `Solo hay ${available} plantas de ${variety}${lot ? ` lote ${lot}` : ""} en inventario.` : `No hay plantas de ${variety}${lot ? ` lote ${lot}` : ""} en inventario.`, "error");
  }
  let archivoId: number | null = null;
  try { archivoId = await saveUpload(fd.get("archivo"), user.id); } catch (e) { return flash((e as Error).message, "error"); }
  const values = {
    haciendaId, type, quantity, date, variety,
    lot: strOrNull(fd, "lot"), party: strOrNull(fd, "party"), description: strOrNull(fd, "description"),
    createdBy: user.id,
  };
  if (id) await db.update(t.plantMovimientos).set(archivoId ? { ...values, archivoId } : values).where(eq(t.plantMovimientos.id, id));
  else await db.insert(t.plantMovimientos).values({ ...values, archivoId });
  await flash("Registro de plantas guardado.");
  redirect(`/haciendas/${haciendaId}/plantas`);
}

export async function deletePlantMovimiento(fd: FormData) {
  await requireUser();
  const id = intOrNull(fd, "id");
  const haciendaId = intOrNull(fd, "haciendaId");
  if (id) await db.delete(t.plantMovimientos).where(eq(t.plantMovimientos.id, id));
  await flash("Registro eliminado.");
  redirect(`/haciendas/${haciendaId}/plantas`);
}
