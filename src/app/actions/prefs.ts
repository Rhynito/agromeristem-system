"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, t } from "@/db";
import { requireUser } from "@/lib/auth";

const THEMES = ["light", "dark", "system"];
const FONTS = ["normal", "grande", "muy-grande"];

export async function setPreferences(prefs: { theme?: string; fontScale?: string }) {
  const user = await requireUser();
  const patch: { theme?: string; fontScale?: string } = {};
  if (prefs.theme && THEMES.includes(prefs.theme)) patch.theme = prefs.theme;
  if (prefs.fontScale && FONTS.includes(prefs.fontScale)) patch.fontScale = prefs.fontScale;
  if (Object.keys(patch).length) await db.update(t.users).set(patch).where(eq(t.users.id, user.id));
  revalidatePath("/", "layout");
}
