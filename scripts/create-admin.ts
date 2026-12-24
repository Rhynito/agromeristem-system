/** Uso: npm run admin:create -- "Nombre" correo@dominio.com "clave" */
import "./load-env";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db, pool, t } from "../src/db";
import { runMigrations } from "../src/db/migrate";

async function main() {
  const [name, email, password] = process.argv.slice(2);
  if (!name || !email || !password) throw new Error('Uso: npm run admin:create -- "Nombre" correo clave');
  await runMigrations();
  const passwordHash = await bcrypt.hash(password, 10);
  const existing = await db.select().from(t.users).where(eq(t.users.email, email.toLowerCase()));
  if (existing.length) {
    await db.update(t.users).set({ name, passwordHash, active: true }).where(eq(t.users.email, email.toLowerCase()));
    console.log("Administrador actualizado:", email);
  } else {
    await db.insert(t.users).values({ name, email: email.toLowerCase(), passwordHash });
    console.log("Administrador creado:", email);
  }
}
main().catch((e) => { console.error(e.message); process.exitCode = 1; }).finally(() => pool.end());
