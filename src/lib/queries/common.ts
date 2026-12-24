import "server-only";
import { asc, eq } from "drizzle-orm";
import { db, t } from "@/db";

export const listLabores = (onlyActive = true) =>
  db.select().from(t.labores).where(onlyActive ? eq(t.labores.active, true) : undefined).orderBy(asc(t.labores.sortOrder), asc(t.labores.name));
export const listClientes = () => db.select().from(t.clientes).where(eq(t.clientes.active, true)).orderBy(asc(t.clientes.name));
export const listProveedores = () => db.select().from(t.proveedores).where(eq(t.proveedores.active, true)).orderBy(asc(t.proveedores.name));
export const listHaciendas = () => db.select().from(t.haciendas).where(eq(t.haciendas.active, true)).orderBy(asc(t.haciendas.name));
export const listTiposTrabajo = () => db.select().from(t.tiposTrabajo).where(eq(t.tiposTrabajo.active, true)).orderBy(asc(t.tiposTrabajo.name));
export const listCategorias = () => db.select().from(t.categorias).orderBy(asc(t.categorias.type), asc(t.categorias.name));
export const listMaquinas = () => db.select().from(t.maquinas).where(eq(t.maquinas.active, true)).orderBy(asc(t.maquinas.name));

export async function getHacienda(id: number) {
  const [h] = await db.select().from(t.haciendas).where(eq(t.haciendas.id, id));
  return h ?? null;
}

export const byId = <T extends { id: number }>(rows: T[]) => new Map(rows.map((r) => [r.id, r]));
