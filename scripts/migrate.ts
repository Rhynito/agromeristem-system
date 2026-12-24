import "./load-env";
import { runMigrations } from "../src/db/migrate";
import { pool } from "../src/db";

runMigrations()
  .then(() => console.log("Migraciones aplicadas"))
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => pool.end());
