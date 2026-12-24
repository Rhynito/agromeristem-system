import bcrypt from "bcryptjs";
import { db, t } from "./index";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function empty(table: any) {
  const rows = await db.select().from(table).limit(1);
  return rows.length === 0;
}

/** Labores, categorías y tipos de trabajo iniciales (solo si esas tablas están vacías). */
export async function base() {
  if (await empty(t.labores)) {
    await db.insert(t.labores).values([
      { name: "Llenador de fundas", color: "#2e7d32", payType: "dia", rate: 17, defaultQty: 1, sortOrder: 1 },
      { name: "Parafranero", color: "#f2c230", payType: "dia", rate: 18, defaultQty: 1, sortOrder: 2 },
      { name: "Trasplante", color: "#1e88e5", payType: "dia", rate: 18, defaultQty: 1, sortOrder: 3 },
      { name: "Riego", color: "#00897b", payType: "hora", rate: 2.5, defaultQty: 8, sortOrder: 4 },
      { name: "Fumigación", color: "#8e24aa", payType: "hora", rate: 3, defaultQty: 8, sortOrder: 5 },
      { name: "Limpieza / deshierbe", color: "#6d4c41", payType: "dia", rate: 16, defaultQty: 1, sortOrder: 6 },
      { name: "Carga y despacho", color: "#ef6c00", payType: "hora", rate: 2.75, defaultQty: 8, sortOrder: 7 },
    ]);
    console.log("[setup] labores iniciales");
  }
  if (await empty(t.categorias)) {
    await db.insert(t.categorias).values([
      { name: "Nómina", type: "egreso", color: "#2e7d32" },
      { name: "Combustible", type: "egreso", color: "#f59e0b" },
      { name: "Compras e insumos", type: "egreso", color: "#1e88e5" },
      { name: "Alquiler de maquinaria", type: "egreso", color: "#8e24aa" },
      { name: "Mantenimiento y repuestos", type: "egreso", color: "#6d4c41" },
      { name: "Servicios básicos", type: "egreso", color: "#00897b" },
      { name: "Impuestos y permisos", type: "egreso", color: "#e53935" },
      { name: "Otros gastos", type: "egreso", color: "#546e7a" },
      { name: "Venta de plantas", type: "ingreso", color: "#2e7d32" },
      { name: "Trabajos de maquinaria", type: "ingreso", color: "#f2c230" },
      { name: "Otros ingresos", type: "ingreso", color: "#1e88e5" },
    ]);
    console.log("[setup] categorías iniciales");
  }
  if (await empty(t.tiposTrabajo)) {
    await db.insert(t.tiposTrabajo).values([
      { name: "Excavación", unit: "hora", defaultPrice: 45, color: "#f59e0b" },
      { name: "Limpieza de canales", unit: "hora", defaultPrice: 40, color: "#1e88e5" },
      { name: "Nivelación de terreno", unit: "hora", defaultPrice: 42, color: "#6d4c41" },
      { name: "Carga de material", unit: "viaje", defaultPrice: 25, color: "#8e24aa" },
    ]);
    console.log("[setup] tipos de trabajo iniciales");
  }
}

/**
 * Primer arranque: si no hay ningún usuario y existen ADMIN_EMAIL y ADMIN_PASSWORD,
 * crea ese administrador. Si ya hay usuarios, no hace nada (no se puede usar para entrar).
 */
export async function bootstrapAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? "";
  if (!email || !password) return;
  if (!(await empty(t.users))) return;
  if (password.length < 8) return console.error("[setup] ADMIN_PASSWORD debe tener al menos 8 caracteres");
  await db.insert(t.users).values({ name: process.env.ADMIN_NAME?.trim() || "Administrador", email, passwordHash: await bcrypt.hash(password, 10) });
  console.log("[setup] administrador creado:", email);
}
