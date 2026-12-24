import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { pool?: mysql.Pool };

const env = (...names: string[]) => names.map((n) => process.env[n]).find((v) => v && v.trim())?.trim();

/** Acepta DATABASE_URL o las variables sueltas que algunos paneles (Hostinger) crean solos. */
function connection(): mysql.PoolOptions | null {
  const url = env("DATABASE_URL", "MYSQL_URL");
  if (url) return { uri: url };
  const database = env("DB_NAME", "DB_DATABASE", "DATABASE_NAME", "MYSQL_DATABASE");
  const user = env("DB_USER", "DB_USERNAME", "DATABASE_USER", "MYSQL_USER");
  if (!database || !user) return null;
  return {
    host: env("DB_HOST", "DATABASE_HOST", "MYSQL_HOST") || "localhost",
    port: Number(env("DB_PORT", "DATABASE_PORT", "MYSQL_PORT") || 3306),
    user,
    password: env("DB_PASSWORD", "DB_PASS", "DATABASE_PASSWORD", "MYSQL_PASSWORD") || "",
    database,
  };
}

function createPool() {
  const conn = connection();
  // Sin datos de conexión la app compila igual; solo fallarán las consultas hasta configurarlos.
  if (!conn && process.env.NEXT_PHASE !== "phase-production-build") console.error("[db] Faltan los datos de la base: configura DATABASE_URL (o DB_HOST, DB_USER, DB_PASSWORD, DB_NAME)");
  return mysql.createPool({ ...(conn ?? { uri: "mysql://sin-configurar@127.0.0.1:3306/sin_configurar" }), connectionLimit: 5, dateStrings: true, timezone: "Z" });
}

export const pool = globalForDb.pool ?? createPool();
if (process.env.NODE_ENV !== "production") globalForDb.pool = pool;

export const db = drizzle(pool, { schema, mode: "default" });
export * as t from "./schema";
