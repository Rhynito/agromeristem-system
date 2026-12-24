import { migrate } from "drizzle-orm/mysql2/migrator";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { db } from "./index";
import { MIGRATIONS } from "./migrations.generated";

/** Escribe las migraciones incluidas en el código en una carpeta temporal y devuelve su ruta. */
function migrationsFolder() {
  const dir = path.join(os.tmpdir(), "agromeristem-migraciones");
  for (const [name, content] of Object.entries(MIGRATIONS)) {
    const file = path.join(dir, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
  }
  return dir;
}

/** Aplica las migraciones pendientes. Es seguro llamarla varias veces. */
export async function runMigrations() {
  await migrate(db, { migrationsFolder: migrationsFolder() });
}
