"use server";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, t } from "@/db";
import { requireUser } from "@/lib/auth";
import { flash } from "@/lib/flash";
import { bool, intOrNull, num, numOrNull, round2, str, strOrNull } from "@/lib/form";
import { isValidDate, today, weekDays } from "@/lib/dates";

export async function saveMaquina(fd: FormData) {
  await requireUser();
  const id = intOrNull(fd, "id");
  const ownership = str(fd, "ownership") === "alquilada" ? "alquilada" : "propia";
  const v = {
    name: str(fd, "name"),
    kind: str(fd, "kind") || "Excavadora",
    ownership,
    proveedorId: ownership === "alquilada" ? intOrNull(fd, "proveedorId") : null,
    brandModel: strOrNull(fd, "brandModel"),
    serial: strOrNull(fd, "serial"),
    hourlyCost: ownership === "alquilada" ? numOrNull(fd, "hourlyCost") : null,
    operator: strOrNull(fd, "operator"),
    color: str(fd, "color") || "#d28e05",
    notes: strOrNull(fd, "notes"),
    active: id ? bool(fd, "active") : true,
  };
  if (!v.name) return flash("Escribe un nombre para la máquina.", "error");
  if (id) {
    await db.update(t.maquinas).set(v).where(eq(t.maquinas.id, id));
    await flash("Máquina actualizada.");
    redirect(`/maquinaria/${id}`);
  }
  const [r] = await db.insert(t.maquinas).values(v).$returningId();
  await flash("Máquina agregada. Ya puedes llenar su hoja semanal.");
  redirect(`/maquinaria/${r.id}`);
}

export async function saveHojaSemanal(fd: FormData) {
  await requireUser();
  const maquinaId = intOrNull(fd, "maquinaId");
  const week = str(fd, "week");
  if (!maquinaId || !isValidDate(week)) return;
  let saved = 0;
  for (const d of weekDays(week)) {
    const v = {
      hours: num(fd, `hours_${d}`),
      tipoTrabajoId: intOrNull(fd, `tipo_${d}`),
      clienteId: intOrNull(fd, `cliente_${d}`),
      place: strOrNull(fd, `place_${d}`),
      fuel: num(fd, `fuel_${d}`),
      food: num(fd, `food_${d}`),
      extra: num(fd, `extra_${d}`),
      extraDetail: strOrNull(fd, `extraDetail_${d}`),
      notes: strOrNull(fd, `notes_${d}`),
    };
    const empty = !v.hours && !v.fuel && !v.food && !v.extra && !v.tipoTrabajoId && !v.clienteId && !v.place && !v.notes && !v.extraDetail;
    const [existing] = await db.select({ id: t.maquinaRegistros.id }).from(t.maquinaRegistros).where(and(eq(t.maquinaRegistros.maquinaId, maquinaId), eq(t.maquinaRegistros.date, d)));
    if (empty) {
      if (existing) await db.delete(t.maquinaRegistros).where(eq(t.maquinaRegistros.id, existing.id));
      continue;
    }
    saved++;
    if (existing) await db.update(t.maquinaRegistros).set(v).where(eq(t.maquinaRegistros.id, existing.id));
    else await db.insert(t.maquinaRegistros).values({ ...v, maquinaId, date: d });
  }
  await flash(`Hoja guardada: ${saved} día(s) con datos.`);
  redirect(`/maquinaria/${maquinaId}?semana=${week}`);
}

/* ---------- Tipos de trabajo y precios ---------- */
export async function saveTipoTrabajo(fd: FormData) {
  await requireUser();
  const id = intOrNull(fd, "id");
  const v = { name: str(fd, "name"), unit: str(fd, "unit") || "hora", defaultPrice: num(fd, "defaultPrice"), color: str(fd, "color") || "#257de0", active: id ? bool(fd, "active") : true };
  if (!v.name) return flash("Escribe el nombre del trabajo.", "error");
  let tid = id;
  if (id) await db.update(t.tiposTrabajo).set(v).where(eq(t.tiposTrabajo.id, id));
  else tid = (await db.insert(t.tiposTrabajo).values(v).$returningId())[0].id;
  await flash("Tipo de trabajo guardado.");
  redirect(`/maquinaria/tipos-trabajo?tipo=${tid}`);
}

export async function savePrecio(fd: FormData) {
  await requireUser();
  const tipoTrabajoId = intOrNull(fd, "tipoTrabajoId");
  const kind = str(fd, "kind");
  const partyId = intOrNull(fd, "partyId");
  const price = numOrNull(fd, "price");
  if (!tipoTrabajoId || !partyId) return flash("Elige el proveedor o cliente.", "error");
  if (kind === "proveedor") {
    await db.delete(t.proveedorPrecios).where(and(eq(t.proveedorPrecios.tipoTrabajoId, tipoTrabajoId), eq(t.proveedorPrecios.proveedorId, partyId)));
    if (price !== null) await db.insert(t.proveedorPrecios).values({ tipoTrabajoId, proveedorId: partyId, price });
  } else {
    await db.delete(t.clientePrecios).where(and(eq(t.clientePrecios.tipoTrabajoId, tipoTrabajoId), eq(t.clientePrecios.clienteId, partyId)));
    if (price !== null) await db.insert(t.clientePrecios).values({ tipoTrabajoId, clienteId: partyId, price });
  }
  await flash(price === null ? "Precio quitado." : "Precio guardado.");
  redirect(`/maquinaria/tipos-trabajo?tipo=${tipoTrabajoId}`);
}

/* ---------- Órdenes de trabajo ---------- */
async function priceFor(clienteId: number, tipoTrabajoId: number) {
  const [special] = await db.select().from(t.clientePrecios).where(and(eq(t.clientePrecios.clienteId, clienteId), eq(t.clientePrecios.tipoTrabajoId, tipoTrabajoId)));
  if (special) return { price: special.price, special: true };
  const [tipo] = await db.select().from(t.tiposTrabajo).where(eq(t.tiposTrabajo.id, tipoTrabajoId));
  return { price: tipo?.defaultPrice ?? 0, special: false };
}

export async function saveOrden(fd: FormData) {
  await requireUser();
  const id = intOrNull(fd, "id");
  const clienteId = intOrNull(fd, "clienteId");
  const tipoTrabajoId = intOrNull(fd, "tipoTrabajoId");
  const date = str(fd, "date") || today();
  if (!clienteId || !tipoTrabajoId || !isValidDate(date)) return flash("Elige el cliente, el tipo de trabajo y la fecha.", "error");
  const quantity = num(fd, "quantity", 1);
  const auto = await priceFor(clienteId, tipoTrabajoId);
  const typed = numOrNull(fd, "unitPrice");
  const unitPrice = typed ?? auto.price;
  const v = {
    clienteId, tipoTrabajoId, date, quantity, unitPrice,
    specialPrice: typed !== null ? typed !== auto.price || auto.special : auto.special,
    total: round2(quantity * unitPrice),
    maquinaId: intOrNull(fd, "maquinaId"),
    dueDate: isValidDate(str(fd, "dueDate")) ? str(fd, "dueDate") : null,
    place: strOrNull(fd, "place"),
    notes: strOrNull(fd, "notes"),
  };
  if (id) await db.update(t.ordenesTrabajo).set(v).where(eq(t.ordenesTrabajo.id, id));
  else await db.insert(t.ordenesTrabajo).values(v);
  await flash(id ? "Orden actualizada." : "Orden de trabajo creada.");
  redirect("/maquinaria/ordenes");
}

export async function setOrdenStatus(fd: FormData) {
  await requireUser();
  const id = intOrNull(fd, "id");
  const status = str(fd, "status");
  if (!id || !["pendiente", "en_proceso", "terminada", "cobrada"].includes(status)) return;
  const [o] = await db.select().from(t.ordenesTrabajo).where(eq(t.ordenesTrabajo.id, id));
  if (!o) return;
  let movimientoId = o.movimientoId;
  if (status === "cobrada" && !movimientoId) {
    const [tipo] = await db.select().from(t.tiposTrabajo).where(eq(t.tiposTrabajo.id, o.tipoTrabajoId));
    const [cat] = await db.select().from(t.categorias).where(and(eq(t.categorias.name, "Trabajos de maquinaria"), eq(t.categorias.type, "ingreso")));
    const [r] = await db.insert(t.movimientos).values({
      date: today(), type: "ingreso", amount: o.total, categoriaId: cat?.id ?? null, clienteId: o.clienteId,
      description: `Orden #${o.id}: ${tipo?.name ?? "Trabajo"}`, source: "orden", reference: `orden:${o.id}`,
    }).$returningId();
    movimientoId = r.id;
  }
  if (status !== "cobrada" && movimientoId) {
    await db.delete(t.movimientos).where(eq(t.movimientos.id, movimientoId));
    movimientoId = null;
  }
  await db.update(t.ordenesTrabajo).set({ status, movimientoId }).where(eq(t.ordenesTrabajo.id, id));
  await flash(status === "cobrada" ? "Orden cobrada: se registró el ingreso en Finanzas." : "Estado actualizado.");
  redirect("/maquinaria/ordenes");
}

export async function deleteOrden(fd: FormData) {
  await requireUser();
  const id = intOrNull(fd, "id");
  if (!id) return;
  const [o] = await db.select().from(t.ordenesTrabajo).where(eq(t.ordenesTrabajo.id, id));
  if (o?.movimientoId) await db.delete(t.movimientos).where(eq(t.movimientos.id, o.movimientoId));
  await db.delete(t.ordenesTrabajo).where(eq(t.ordenesTrabajo.id, id));
  await flash("Orden eliminada.");
  redirect("/maquinaria/ordenes");
}
