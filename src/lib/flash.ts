import "server-only";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";

/** Muestra un aviso verde (o rojo) en la siguiente pantalla y refresca los datos. */
export async function flash(message: string, kind: "ok" | "error" = "ok") {
  const jar = await cookies();
  jar.set("flash", encodeURIComponent(JSON.stringify({ message, kind, n: Date.now() })), { path: "/", maxAge: 20, httpOnly: false, sameSite: "lax" });
  revalidatePath("/", "layout");
}
