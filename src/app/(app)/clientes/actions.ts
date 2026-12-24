"use server";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, t } from "@/db";
import { requireUser } from "@/lib/auth";
import { flash } from "@/lib/flash";
import { bool, intOrNull, str, strOrNull } from "@/lib/form";

function contactValues(fd: FormData) {
  return {
    name: str(fd, "name"),
    ruc: strOrNull(fd, "ruc"),
    phone: strOrNull(fd, "phone"),
    email: strOrNull(fd, "email"),
    address: strOrNull(fd, "address"),
    notes: strOrNull(fd, "notes"),
  };
}

export async function saveCliente(fd: FormData) {
  await requireUser();
  const id = intOrNull(fd, "id");
  const v = { ...contactValues(fd), active: id ? bool(fd, "active") : true };
  if (!v.name) return flash("Escribe el nombre del cliente.", "error");
  if (id) await db.update(t.clientes).set(v).where(eq(t.clientes.id, id));
  else await db.insert(t.clientes).values(v);
  await flash(id ? "Cliente actualizado." : "Cliente agregado.");
  redirect(str(fd, "back") || "/clientes");
}

export async function saveProveedor(fd: FormData) {
  await requireUser();
  const id = intOrNull(fd, "id");
  const v = { ...contactValues(fd), category: str(fd, "category") || "otros", active: id ? bool(fd, "active") : true };
  if (!v.name) return flash("Escribe el nombre del proveedor.", "error");
  if (id) await db.update(t.proveedores).set(v).where(eq(t.proveedores.id, id));
  else await db.insert(t.proveedores).values(v);
  await flash(id ? "Proveedor actualizado." : "Proveedor agregado.");
  redirect(str(fd, "back") || "/proveedores");
}
