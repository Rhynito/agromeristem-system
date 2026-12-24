import { eq } from "drizzle-orm";
import { db, t } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { readUpload } from "@/lib/storage";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getCurrentUser())) return new Response("No autorizado", { status: 401 });
  const { id } = await params;
  const [file] = await db.select().from(t.archivos).where(eq(t.archivos.id, Number(id)));
  if (!file) return new Response("No encontrado", { status: 404 });
  try {
    const data = await readUpload(file.storedName);
    const inline = /^(image\/|application\/pdf)/.test(file.mime);
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": file.mime,
        "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(file.originalName)}`,
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    if (file.driveLink) return Response.redirect(file.driveLink, 302);
    return new Response("El archivo no está en el servidor", { status: 404 });
  }
}
