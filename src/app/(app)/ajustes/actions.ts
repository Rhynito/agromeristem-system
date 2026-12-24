"use server";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { and, eq, ne, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { SESSION_COOKIE, cookieOptions, signSession } from "@/lib/session";
import { db, t } from "@/db";
import { requireUser } from "@/lib/auth";
import { flash } from "@/lib/flash";
import { bool, intOrNull, num, str } from "@/lib/form";

export async function saveLabor(fd: FormData) {
  await requireUser();
  const id = intOrNull(fd, "id");
  const payType = str(fd, "payType") === "hora" ? "hora" : "dia";
  const values = {
    name: str(fd, "name"),
    color: str(fd, "color") || "#2e7d32",
    payType,
    rate: num(fd, "rate"),
    defaultQty: num(fd, "defaultQty", payType === "hora" ? 8 : 1),
    sortOrder: num(fd, "sortOrder"),
    active: id ? bool(fd, "active") : true,
  };
  if (!values.name) return flash("Escribe el nombre de la labor.", "error");
  if (id) await db.update(t.labores).set(values).where(eq(t.labores.id, id));
  else await db.insert(t.labores).values(values);
  await flash(id ? "Labor actualizada. Los pagos ya registrados no cambian." : "Labor creada.");
  redirect("/ajustes/labores");
}

export async function saveCategoria(fd: FormData) {
  await requireUser();
  const id = intOrNull(fd, "id");
  const values = { name: str(fd, "name"), type: str(fd, "type") === "ingreso" ? "ingreso" : "egreso", color: str(fd, "color") || "#2e7d32" };
  if (!values.name) return flash("Escribe el nombre.", "error");
  if (id) await db.update(t.categorias).set(values).where(eq(t.categorias.id, id));
  else await db.insert(t.categorias).values(values);
  await flash("Categoría guardada.");
  redirect("/ajustes/categorias");
}

export async function deleteCategoria(fd: FormData) {
  await requireUser();
  const id = intOrNull(fd, "id");
  if (!id) return;
  await db.update(t.movimientos).set({ categoriaId: null }).where(eq(t.movimientos.categoriaId, id));
  await db.delete(t.categorias).where(eq(t.categorias.id, id));
  await flash("Categoría eliminada. Sus movimientos quedaron sin categoría.");
  redirect("/ajustes/categorias");
}

export async function saveUsuario(fd: FormData) {
  const me = await requireUser();
  const id = intOrNull(fd, "id");
  const email = str(fd, "email").toLowerCase();
  const name = str(fd, "name");
  const password = str(fd, "password");
  if (!name || !email) return flash("Nombre y correo son obligatorios.", "error");
  const [dupe] = await db.select().from(t.users).where(id ? and(eq(t.users.email, email), ne(t.users.id, id)) : eq(t.users.email, email));
  if (dupe) return flash("Ya existe un usuario con ese correo.", "error");
  if (!id && password.length < 8) return flash("La contraseña debe tener al menos 8 caracteres.", "error");
  if (id && password && password.length < 8) return flash("La contraseña debe tener al menos 8 caracteres.", "error");
  const active = id === me.id ? true : id ? bool(fd, "active") : true;
  const patch = { name, email, active, ...(password ? { passwordHash: await bcrypt.hash(password, 10) } : {}) };
  // Cambiar la clave o bloquear la cuenta cierra todas sus sesiones abiertas.
  const revoke = id && (password || !active) ? { sessionVersion: sql`${t.users.sessionVersion} + 1` } : {};
  if (id) await db.update(t.users).set({ ...patch, ...revoke }).where(eq(t.users.id, id));
  else await db.insert(t.users).values({ name, email, passwordHash: await bcrypt.hash(password, 10) });
  await flash(id ? "Usuario actualizado." : "Administrador creado. Ya puede ingresar con su correo.");
  redirect("/ajustes/usuarios");
}

export async function saveCuenta(fd: FormData) {
  const me = await requireUser();
  const name = str(fd, "name");
  const current = str(fd, "current");
  const password = str(fd, "password");
  const theme = str(fd, "theme");
  const fontScale = str(fd, "fontScale");
  const patch: Partial<typeof t.users.$inferInsert> = {};
  if (name) patch.name = name;
  if (["light", "dark", "system"].includes(theme)) patch.theme = theme;
  if (["normal", "grande", "muy-grande"].includes(fontScale)) patch.fontScale = fontScale;
  if (password) {
    if (!(await bcrypt.compare(current, me.passwordHash))) return flash("La contraseña actual no es correcta.", "error");
    if (password.length < 8) return flash("La nueva contraseña debe tener al menos 8 caracteres.", "error");
    patch.passwordHash = await bcrypt.hash(password, 10);
    patch.sessionVersion = me.sessionVersion + 1; // cierra la sesión en los demás dispositivos
  }
  await db.update(t.users).set(patch).where(eq(t.users.id, me.id));
  if (patch.sessionVersion !== undefined) {
    (await cookies()).set(SESSION_COOKIE, await signSession({ uid: me.id, v: patch.sessionVersion }), cookieOptions());
  }
  await flash(password ? "Datos y contraseña actualizados." : "Preferencias guardadas.");
  redirect("/ajustes/cuenta");
}
