// Funciones de sesión que funcionan tanto en middleware (edge) como en el servidor.
import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "agro_session";
export const SESSION_DAYS = 30;

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16) throw new Error("Configura AUTH_SECRET (mínimo 16 caracteres) en .env");
  return new TextEncoder().encode(s);
}

export type SessionPayload = { uid: number };

export async function signSession(payload: SessionPayload) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secret());
}

export async function verifySession(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return typeof payload.uid === "number" ? { uid: payload.uid } : null;
  } catch {
    return null;
  }
}
