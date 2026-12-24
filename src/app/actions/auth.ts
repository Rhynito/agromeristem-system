"use server";
import bcrypt from "bcryptjs";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { eq, sql } from "drizzle-orm";
import { db, t } from "@/db";
import { SESSION_COOKIE, cookieOptions, signSession } from "@/lib/session";
import { getCurrentUser } from "@/lib/auth";
import { str } from "@/lib/form";

export type LoginState = { error?: string };

// Límite de intentos en memoria: por correo y por IP.
const WINDOW = 15 * 60_000;
const MAX_PER_EMAIL = 5;
const MAX_PER_IP = 20;
const attempts = new Map<string, { n: number; until: number }>();
const blocked = (k: string, max: number) => {
  const a = attempts.get(k);
  return !!a && a.until > Date.now() && a.n >= max;
};
const fail = (k: string) => {
  const a = attempts.get(k);
  attempts.set(k, { n: a && a.until > Date.now() ? a.n + 1 : 1, until: Date.now() + WINDOW });
};
// Hash falso: así tarda lo mismo si el correo no existe (no se puede adivinar qué correos hay).
const DUMMY_HASH = bcrypt.hashSync("no-es-una-clave-real", 10);

function safeNext(next: string) {
  return next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") && !next.startsWith("/login") ? next : "/";
}

export async function login(_prev: LoginState, fd: FormData): Promise<LoginState> {
  const email = str(fd, "email").toLowerCase().slice(0, 190);
  const password = str(fd, "password").slice(0, 200);
  const next = str(fd, "next");
  if (!email || !password) return { error: "Escribe tu correo y tu contraseña." };

  const h = await headers();
  const ip = (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "local").trim();
  if (blocked(`e:${email}`, MAX_PER_EMAIL) || blocked(`ip:${ip}`, MAX_PER_IP))
    return { error: "Demasiados intentos. Espera 15 minutos e inténtalo otra vez." };

  const [user] = await db.select().from(t.users).where(eq(t.users.email, email));
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !user.active || !ok) {
    fail(`e:${email}`);
    fail(`ip:${ip}`);
    return { error: "Correo o contraseña incorrectos." };
  }
  attempts.delete(`e:${email}`);
  await db.update(t.users).set({ lastLoginAt: new Date() }).where(eq(t.users.id, user.id));
  const token = await signSession({ uid: user.id, v: user.sessionVersion });
  (await cookies()).set(SESSION_COOKIE, token, cookieOptions());
  redirect(safeNext(next));
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}

/** Cierra la sesión en todos los dispositivos (celulares, otras computadoras). */
export async function logoutEverywhere() {
  const user = await getCurrentUser();
  if (user) await db.update(t.users).set({ sessionVersion: sql`${t.users.sessionVersion} + 1` }).where(eq(t.users.id, user.id));
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
