import {
  mysqlTable, int, varchar, text, boolean, date, datetime, decimal, double, uniqueIndex, index,
} from "drizzle-orm/mysql-core";
import { sql } from "drizzle-orm";

const id = () => int("id").autoincrement().primaryKey();
const money = (name: string) => decimal(name, { precision: 14, scale: 2, mode: "number" });
const createdAt = () => datetime("created_at").notNull().default(sql`CURRENT_TIMESTAMP`);
const day = (name: string) => date(name, { mode: "string" });

/* ---------- Usuarios ---------- */
export const users = mysqlTable("users", {
  id: id(),
  name: varchar("name", { length: 120 }).notNull(),
  email: varchar("email", { length: 190 }).notNull(),
  passwordHash: varchar("password_hash", { length: 100 }).notNull(),
  role: varchar("role", { length: 20 }).notNull().default("admin"),
  theme: varchar("theme", { length: 10 }).notNull().default("light"), // light | dark | system
  fontScale: varchar("font_scale", { length: 12 }).notNull().default("normal"), // normal | grande | muy-grande
  active: boolean("active").notNull().default(true),
  /** Se incrementa para cerrar todas las sesiones abiertas del usuario. */
  sessionVersion: int("session_version").notNull().default(0),
  lastLoginAt: datetime("last_login_at"),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("users_email_uq").on(t.email)]);

/* ---------- Archivos subidos ---------- */
export const archivos = mysqlTable("archivos", {
  id: id(),
  originalName: varchar("original_name", { length: 255 }).notNull(),
  storedName: varchar("stored_name", { length: 255 }).notNull(),
  mime: varchar("mime", { length: 120 }).notNull(),
  size: int("size").notNull(),
  driveFileId: varchar("drive_file_id", { length: 120 }),
  driveLink: varchar("drive_link", { length: 500 }),
  uploadedBy: int("uploaded_by"),
  createdAt: createdAt(),
});

/* ---------- Haciendas ---------- */
export const haciendas = mysqlTable("haciendas", {
  id: id(),
  name: varchar("name", { length: 120 }).notNull(),
  location: varchar("location", { length: 200 }),
  hectares: double("hectares"),
  color: varchar("color", { length: 9 }).notNull().default("#2e8b3e"),
  notes: text("notes"),
  /** Día de pago de la nómina: 0 = domingo … 6 = sábado. Vacío = sin día fijo. */
  payDay: int("pay_day"),
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
});

/** Labores / cargos (llenador de fundas, parafinero…). Lista editable con color y forma de pago. */
export const labores = mysqlTable("labores", {
  id: id(),
  name: varchar("name", { length: 120 }).notNull(),
  color: varchar("color", { length: 9 }).notNull().default("#2e8b3e"),
  payType: varchar("pay_type", { length: 10 }).notNull().default("dia"), // hora | dia
  rate: money("rate").notNull().default(0),
  defaultQty: double("default_qty").notNull().default(1), // 1 día u 8 horas
  active: boolean("active").notNull().default(true),
  sortOrder: int("sort_order").notNull().default(0),
});

export const trabajadores = mysqlTable("trabajadores", {
  id: id(),
  haciendaId: int("hacienda_id").notNull(),
  name: varchar("name", { length: 160 }).notNull(),
  cedula: varchar("cedula", { length: 20 }),
  phone: varchar("phone", { length: 40 }),
  defaultLaborId: int("default_labor_id"),
  customRate: money("custom_rate"), // si tiene un pago distinto al de la labor
  active: boolean("active").notNull().default(true),
  notes: text("notes"),
  createdAt: createdAt(),
}, (t) => [index("trab_hacienda_idx").on(t.haciendaId)]);

/** Un registro por trabajador por día. quantity = horas o días según payType. */
export const asistencias = mysqlTable("asistencias", {
  id: id(),
  trabajadorId: int("trabajador_id").notNull(),
  haciendaId: int("hacienda_id").notNull(),
  date: day("date").notNull(),
  laborId: int("labor_id").notNull(),
  payType: varchar("pay_type", { length: 10 }).notNull(),
  quantity: double("quantity").notNull(),
  rate: money("rate").notNull(),
  notes: varchar("notes", { length: 255 }),
}, (t) => [
  uniqueIndex("asis_trab_date_uq").on(t.trabajadorId, t.date),
  index("asis_hac_date_idx").on(t.haciendaId, t.date),
]);

/** Pago semanal de nómina por trabajador. */
export const pagosNomina = mysqlTable("pagos_nomina", {
  id: id(),
  haciendaId: int("hacienda_id").notNull(),
  trabajadorId: int("trabajador_id").notNull(),
  weekStart: day("week_start").notNull(),
  base: money("base").notNull().default(0),
  extra: money("extra").notNull().default(0),
  discount: money("discount").notNull().default(0),
  total: money("total").notNull().default(0),
  paid: boolean("paid").notNull().default(false),
  paidAt: day("paid_at"),
  method: varchar("method", { length: 40 }),
  notes: varchar("notes", { length: 255 }),
  archivoId: int("archivo_id"),
  movimientoId: int("movimiento_id"),
}, (t) => [uniqueIndex("pago_trab_week_uq").on(t.trabajadorId, t.weekStart)]);

/** Inventario de plantas: entradas, salidas, descartes, enfermas y mutaciones. */
export const plantMovimientos = mysqlTable("plant_movimientos", {
  id: id(),
  haciendaId: int("hacienda_id").notNull(),
  date: day("date").notNull(),
  type: varchar("type", { length: 12 }).notNull(), // entrada | salida | descarte | enferma | mutacion
  variety: varchar("variety", { length: 120 }).notNull(),
  lot: varchar("lot", { length: 60 }),
  quantity: int("quantity").notNull(),
  party: varchar("party", { length: 160 }), // origen / destino
  description: text("description"),
  archivoId: int("archivo_id"),
  createdBy: int("created_by"),
  createdAt: createdAt(),
}, (t) => [index("plant_hac_date_idx").on(t.haciendaId, t.date)]);

/* ---------- Contactos ---------- */
export const clientes = mysqlTable("clientes", {
  id: id(),
  name: varchar("name", { length: 180 }).notNull(),
  ruc: varchar("ruc", { length: 20 }),
  phone: varchar("phone", { length: 40 }),
  email: varchar("email", { length: 160 }),
  address: varchar("address", { length: 255 }),
  notes: text("notes"),
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
});

export const proveedores = mysqlTable("proveedores", {
  id: id(),
  name: varchar("name", { length: 180 }).notNull(),
  ruc: varchar("ruc", { length: 20 }),
  category: varchar("category", { length: 30 }).notNull().default("otros"), // maquinaria | insumos | servicios | combustible | otros
  phone: varchar("phone", { length: 40 }),
  email: varchar("email", { length: 160 }),
  address: varchar("address", { length: 255 }),
  notes: text("notes"),
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
}, (t) => [index("prov_ruc_idx").on(t.ruc)]);

/* ---------- Maquinaria ---------- */
export const maquinas = mysqlTable("maquinas", {
  id: id(),
  name: varchar("name", { length: 120 }).notNull(),
  kind: varchar("kind", { length: 60 }).notNull().default("Excavadora"),
  ownership: varchar("ownership", { length: 10 }).notNull().default("propia"), // propia | alquilada
  proveedorId: int("proveedor_id"),
  brandModel: varchar("brand_model", { length: 120 }),
  serial: varchar("serial", { length: 80 }),
  hourlyCost: money("hourly_cost"), // lo que cobra el proveedor por hora (alquiladas)
  operator: varchar("operator", { length: 120 }),
  color: varchar("color", { length: 9 }).notNull().default("#d28e05"),
  notes: text("notes"),
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
});

export const tiposTrabajo = mysqlTable("tipos_trabajo", {
  id: id(),
  name: varchar("name", { length: 120 }).notNull(),
  unit: varchar("unit", { length: 20 }).notNull().default("hora"), // hora | dia | viaje | m3 | unidad
  defaultPrice: money("default_price").notNull().default(0), // precio normal al cliente
  color: varchar("color", { length: 9 }).notNull().default("#257de0"),
  active: boolean("active").notNull().default(true),
});

/** Lo que cobra cada proveedor por un tipo de trabajo (costo). */
export const proveedorPrecios = mysqlTable("proveedor_precios", {
  id: id(),
  proveedorId: int("proveedor_id").notNull(),
  tipoTrabajoId: int("tipo_trabajo_id").notNull(),
  price: money("price").notNull(),
}, (t) => [uniqueIndex("pp_uq").on(t.proveedorId, t.tipoTrabajoId)]);

/** Precio especial para un cliente en un tipo de trabajo. */
export const clientePrecios = mysqlTable("cliente_precios", {
  id: id(),
  clienteId: int("cliente_id").notNull(),
  tipoTrabajoId: int("tipo_trabajo_id").notNull(),
  price: money("price").notNull(),
}, (t) => [uniqueIndex("cp_uq").on(t.clienteId, t.tipoTrabajoId)]);

/** Hoja de trabajo diaria de cada máquina (se ve por semana). */
export const maquinaRegistros = mysqlTable("maquina_registros", {
  id: id(),
  maquinaId: int("maquina_id").notNull(),
  date: day("date").notNull(),
  hours: double("hours").notNull().default(0),
  tipoTrabajoId: int("tipo_trabajo_id"),
  clienteId: int("cliente_id"),
  place: varchar("place", { length: 160 }),
  fuel: money("fuel").notNull().default(0),
  food: money("food").notNull().default(0),
  extra: money("extra").notNull().default(0),
  extraDetail: varchar("extra_detail", { length: 255 }),
  notes: varchar("notes", { length: 255 }),
  archivoId: int("archivo_id"),
}, (t) => [uniqueIndex("mreg_maq_date_uq").on(t.maquinaId, t.date)]);

export const ordenesTrabajo = mysqlTable("ordenes_trabajo", {
  id: id(),
  clienteId: int("cliente_id").notNull(),
  tipoTrabajoId: int("tipo_trabajo_id").notNull(),
  maquinaId: int("maquina_id"),
  date: day("date").notNull(),
  dueDate: day("due_date"),
  quantity: double("quantity").notNull().default(1),
  unitPrice: money("unit_price").notNull(),
  specialPrice: boolean("special_price").notNull().default(false),
  total: money("total").notNull(),
  status: varchar("status", { length: 15 }).notNull().default("pendiente"), // pendiente | en_proceso | terminada | cobrada
  place: varchar("place", { length: 160 }),
  notes: text("notes"),
  movimientoId: int("movimiento_id"),
  createdAt: createdAt(),
});

/* ---------- Finanzas ---------- */
export const categorias = mysqlTable("categorias", {
  id: id(),
  name: varchar("name", { length: 80 }).notNull(),
  type: varchar("type", { length: 10 }).notNull(), // ingreso | egreso
  color: varchar("color", { length: 9 }).notNull().default("#2e8b3e"),
});

export const movimientos = mysqlTable("movimientos", {
  id: id(),
  date: day("date").notNull(),
  type: varchar("type", { length: 10 }).notNull(), // ingreso | egreso
  amount: money("amount").notNull(),
  categoriaId: int("categoria_id"),
  description: varchar("description", { length: 255 }).notNull(),
  clienteId: int("cliente_id"),
  proveedorId: int("proveedor_id"),
  haciendaId: int("hacienda_id"),
  source: varchar("source", { length: 12 }).notNull().default("manual"), // manual | banco | sri | nomina | orden
  reference: varchar("reference", { length: 120 }),
  archivoId: int("archivo_id"),
  createdAt: createdAt(),
}, (t) => [index("mov_date_idx").on(t.date), uniqueIndex("mov_ref_uq").on(t.reference)]);

/** Comprobantes electrónicos importados del SRI. */
export const facturas = mysqlTable("facturas", {
  id: id(),
  claveAcceso: varchar("clave_acceso", { length: 49 }).notNull(),
  docType: varchar("doc_type", { length: 30 }).notNull().default("Factura"),
  number: varchar("number", { length: 20 }),
  issueDate: day("issue_date").notNull(),
  issuerRuc: varchar("issuer_ruc", { length: 20 }).notNull(),
  issuerName: varchar("issuer_name", { length: 255 }).notNull(),
  subtotal: money("subtotal").notNull().default(0),
  iva: money("iva").notNull().default(0),
  total: money("total").notNull(),
  direction: varchar("direction", { length: 10 }).notNull().default("recibida"), // recibida | emitida
  proveedorId: int("proveedor_id"),
  clienteId: int("cliente_id"),
  movimientoId: int("movimiento_id"),
  archivoId: int("archivo_id"),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("fact_clave_uq").on(t.claveAcceso)]);

/* ---------- Calendario ---------- */
export const eventos = mysqlTable("eventos", {
  id: id(),
  title: varchar("title", { length: 200 }).notNull(),
  date: day("date").notNull(),
  time: varchar("time", { length: 5 }),
  kind: varchar("kind", { length: 20 }).notNull().default("otro"), // entrega | pago | cobro | mantenimiento | reunion | otro
  description: text("description"),
  haciendaId: int("hacienda_id"),
  done: boolean("done").notNull().default(false),
  createdAt: createdAt(),
}, (t) => [index("evt_date_idx").on(t.date)]);
