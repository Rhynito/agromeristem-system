// Funciones de sesión que funcionan tanto en middleware (edge) como en el servidor.
import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "agro_session";
export const SESSION_DAYS = 7;

function secret() {
  const s = process.env.AUTH_SECRET ?? "";
  const weak = s.length < 32 || /cambia-esto|dev-secret|changeme/i.test(s);
  if (weak && process.env.NODE_ENV === "production") throw new Error("AUTH_SECRET es débil o falta: usa una clave aleatoria de al menos 32 caracteres.");
  if (s.length < 16) throw new Error("Configura AUTH_SECRET en .env");
  return new TextEncoder().encode(s);
}

export type SessionPayload = { uid: number; v: number };

export async function signSession(payload: SessionPayload) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer("agromeristem")
    .setAudience("agromeristem-admin")
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secret());
}

export async function verifySession(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"], issuer: "agromeristem", audience: "agromeristem-admin" });
    return typeof payload.uid === "number" && typeof payload.v === "number" ? { uid: payload.uid, v: payload.v } : null;
  } catch {
    return null;
  }
}

export const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: SESSION_DAYS * 86400,
});
