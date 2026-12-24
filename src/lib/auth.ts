import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { db, t } from "@/db";
import { SESSION_COOKIE, verifySession } from "./session";

export const getCurrentUser = cache(async () => {
  const jar = await cookies();
  const session = await verifySession(jar.get(SESSION_COOKIE)?.value);
  if (!session) return null;
  const [user] = await db.select().from(t.users).where(eq(t.users.id, session.uid));
  // La cuenta debe existir, estar activa y la sesión no debe haber sido cerrada (cambio de clave, bloqueo…)
  if (!user || !user.active || user.sessionVersion !== session.v) return null;
  return user;
});

export async function requireUser() {
  const user = await getCurrentUser();
  // Sesión inexistente o cerrada: /salir borra la cookie vieja y lleva al login.
  if (!user) redirect("/salir");
  return user;
}
