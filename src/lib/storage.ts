import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { db, t } from "@/db";
import { uploadToDrive, driveEnabled } from "./drive";

export const MAX_UPLOAD = 15 * 1024 * 1024;
const ALLOWED = /^(image\/|application\/pdf|text\/|application\/xml|application\/vnd\.|application\/msword|application\/zip)/;

export function uploadDir() {
  return path.resolve(process.env.UPLOAD_DIR || "./storage/uploads");
}

/** Guarda un archivo del formulario. Devuelve el id en la tabla archivos o null si no se envió nada. */
export async function saveUpload(file: FormDataEntryValue | null, userId?: number): Promise<number | null> {
  if (!file || typeof file === "string" || file.size === 0) return null;
  if (file.size > MAX_UPLOAD) throw new Error("El archivo pesa más de 15 MB.");
  const mime = file.type || "application/octet-stream";
  if (!ALLOWED.test(mime)) throw new Error("Tipo de archivo no permitido. Sube PDF, imagen, Excel o XML.");

  const buf = Buffer.from(await file.arrayBuffer());
  const ext = path.extname(file.name).toLowerCase().replace(/[^.a-z0-9]/g, "").slice(0, 8);
  const ym = new Date().toISOString().slice(0, 7);
  const storedName = `${ym}/${crypto.randomUUID()}${ext}`;
  const full = path.join(uploadDir(), storedName);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, buf);

  let driveFileId: string | null = null;
  let driveLink: string | null = null;
  if (driveEnabled()) {
    try {
      const r = await uploadToDrive(file.name, mime, buf);
      driveFileId = r.id;
      driveLink = r.webViewLink ?? null;
    } catch (e) {
      console.error("[drive] no se pudo subir, queda guardado solo en el servidor", e);
    }
  }

  const [res] = await db.insert(t.archivos).values({
    originalName: file.name.slice(0, 255), storedName, mime, size: file.size, uploadedBy: userId, driveFileId, driveLink,
  }).$returningId();
  return res.id;
}

export async function readUpload(storedName: string) {
  const full = path.join(uploadDir(), storedName);
  if (!full.startsWith(uploadDir() + path.sep)) throw new Error("Ruta inválida");
  return fs.readFile(full);
}
