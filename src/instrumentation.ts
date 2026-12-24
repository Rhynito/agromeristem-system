export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.SKIP_AUTO_MIGRATE !== "1") {
    const { runMigrations } = await import("./db/migrate");
    const { base, bootstrapAdmin } = await import("./db/seed-base");
    try {
      await runMigrations();
      await base(); // datos iniciales solo si las tablas están vacías
      await bootstrapAdmin(); // primer administrador desde ADMIN_EMAIL / ADMIN_PASSWORD
      console.log("[db] base de datos lista");
    } catch (e) {
      console.error("[db] no se pudo preparar la base de datos", e);
    }
  }
}
