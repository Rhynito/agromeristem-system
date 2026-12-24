export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.SKIP_AUTO_MIGRATE !== "1") {
    const { runMigrations } = await import("./db/migrate");
    try {
      await runMigrations();
      console.log("[db] migraciones al día");
    } catch (e) {
      console.error("[db] no se pudieron aplicar las migraciones", e);
    }
  }
}
