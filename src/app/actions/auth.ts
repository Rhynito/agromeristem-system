"use server";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, t } from "@/db";
import { SESSION_COOKIE, SESSION_DAYS, signSession } from "@/lib/session";
import { str } from "@/lib/form";

export type LoginState = { error?: string };

// Límite simple de intentos por correo (en memoria).
const attempts = new Map<string, { n: number; until: number }>();

export async function login(_prev: LoginState, fd: FormData): Promise<LoginState> {
  const email = str(fd, "email").toLowerCase();
  const password = str(fd, "password");
  const next = str(fd, "next");
  if (!email || !password) return { error: "Escribe tu correo y tu contraseña." };

  const a = attempts.get(email);
  if (a && a.n >= 5 && a.until > Date.now()) return { error: "Demasiados intentos. Espera 5 minutos e inténtalo otra vez." };

  const [user] = await db.select().from(t.users).where(eq(t.users.email, email));
  const ok = user && user.active && (await bcrypt.compare(password, user.passwordHash));
  if (!ok) {
    const cur = a && a.until > Date.now() ? a.n + 1 : 1;
    attempts.set(email, { n: cur, until: Date.now() + 5 * 60_000 });
    return { error: "Correo o contraseña incorrectos." };
  }
  attempts.delete(email);
  await db.update(t.users).set({ lastLoginAt: new Date() }).where(eq(t.users.id, user.id));
  const token = await signSession({ uid: user.id });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: SESSION_DAYS * 86400,
  });
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/");
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
