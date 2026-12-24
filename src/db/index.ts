import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { pool?: mysql.Pool };

function createPool() {
  const url = process.env.DATABASE_URL;
  // Sin DATABASE_URL la app compila igual; solo fallarán las consultas hasta configurarla.
  if (!url && process.env.NEXT_PHASE !== "phase-production-build") console.error("[db] Falta DATABASE_URL: configúrala en las variables de entorno");
  return mysql.createPool({ uri: url || "mysql://sin-configurar@127.0.0.1:3306/sin_configurar", connectionLimit: 5, dateStrings: true, timezone: "Z" });
}

export const pool = globalForDb.pool ?? createPool();
if (process.env.NODE_ENV !== "production") globalForDb.pool = pool;

export const db = drizzle(pool, { schema, mode: "default" });
export * as t from "./schema";
