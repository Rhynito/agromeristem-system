// Copia las migraciones de /drizzle dentro del código, para que viajen con el build
// aunque el servidor no reciba la carpeta drizzle/ (p. ej. Hostinger copia solo el build).
import fs from "node:fs";
import path from "node:path";
const dir = path.resolve("drizzle");
const files = {};
for (const f of ["meta/_journal.json", ...fs.readdirSync(dir).filter((f) => f.endsWith(".sql"))]) files[f] = fs.readFileSync(path.join(dir, f), "utf8");
fs.writeFileSync("src/db/migrations.generated.ts", "// Generado por scripts/embed-migrations.mjs. No editar.\nexport const MIGRATIONS: Record<string, string> = " + JSON.stringify(files, null, 2) + ";\n");
console.log("[migraciones] incluidas:", Object.keys(files).length - 1);
