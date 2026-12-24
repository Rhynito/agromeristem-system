import { migrate } from "drizzle-orm/mysql2/migrator";
import path from "node:path";
import { db } from "./index";

/** Aplica las migraciones pendientes de la carpeta /drizzle. Es seguro llamarla varias veces. */
export async function runMigrations() {
  await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
}
