"use server";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, t } from "@/db";
import { requireUser } from "@/lib/auth";
import { flash } from "@/lib/flash";
import { bool, intOrNull, str, strOrNull } from "@/lib/form";
import { isValidDate } from "@/lib/dates";

export async function saveEvento(fd: FormData) {
  await requireUser();
  const id = intOrNull(fd, "id");
  const date = str(fd, "date");
  const v = { title: str(fd, "title"), date, time: strOrNull(fd, "time"), kind: str(fd, "kind") || "otro", description: strOrNull(fd, "description"), haciendaId: intOrNull(fd, "haciendaId"), done: bool(fd, "done") };
  if (!v.title || !isValidDate(date)) return flash("Escribe un título y una fecha.", "error");
  if (id) await db.update(t.eventos).set(v).where(eq(t.eventos.id, id));
  else await db.insert(t.eventos).values(v);
  await flash("Fecha guardada en el calendario.");
  redirect(`/calendario?mes=${date.slice(0, 7)}`);
}

export async function toggleEvento(fd: FormData) {
  await requireUser();
  const id = intOrNull(fd, "id");
  if (!id) return;
  const [e] = await db.select().from(t.eventos).where(eq(t.eventos.id, id));
  if (e) await db.update(t.eventos).set({ done: !e.done }).where(eq(t.eventos.id, id));
  await flash(e?.done ? "Marcado como pendiente." : "Marcado como hecho.");
}

export async function deleteEvento(fd: FormData) {
  await requireUser();
  const id = intOrNull(fd, "id");
  if (id) await db.delete(t.eventos).where(eq(t.eventos.id, id));
  await flash("Evento eliminado.");
  redirect(`/calendario?mes=${str(fd, "mes")}`);
}
