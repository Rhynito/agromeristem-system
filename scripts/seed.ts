/**
 * Datos iniciales: labores, categorías y tipos de trabajo (solo si las tablas están vacías).
 *   npm run db:seed            -> datos base
 *   npm run db:seed -- --demo  -> además, datos de ejemplo para probar (NO usar en producción)
 */
import "./load-env";
import bcrypt from "bcryptjs";
import { db, pool, t } from "../src/db";
import { runMigrations } from "../src/db/migrate";
import { addDays, today, weekStart } from "../src/lib/dates";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function empty(table: any) {
  const rows = await db.select().from(table).limit(1);
  return rows.length === 0;
}

async function base() {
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
    console.log("✓ labores");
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
    console.log("✓ categorías");
  }
  if (await empty(t.tiposTrabajo)) {
    await db.insert(t.tiposTrabajo).values([
      { name: "Excavación", unit: "hora", defaultPrice: 45, color: "#f59e0b" },
      { name: "Limpieza de canales", unit: "hora", defaultPrice: 40, color: "#1e88e5" },
      { name: "Nivelación de terreno", unit: "hora", defaultPrice: 42, color: "#6d4c41" },
      { name: "Carga de material", unit: "viaje", defaultPrice: 25, color: "#8e24aa" },
    ]);
    console.log("✓ tipos de trabajo");
  }
}

async function demo() {
  if (!(await empty(t.haciendas))) return console.log("Ya hay haciendas: no se cargan datos de ejemplo.");
  const now = today();
  const ws = weekStart(now);
  const [h1] = await db.insert(t.haciendas).values({ name: "Hacienda La Esperanza", location: "El Guabo, El Oro", hectares: 42, color: "#2e7d32" }).$returningId();
  const [h2] = await db.insert(t.haciendas).values({ name: "Vivero San José", location: "Machala", hectares: 8, color: "#f59e0b" }).$returningId();
  const labores = await db.select().from(t.labores);
  const L = (n: string) => labores.find((l) => l.name.startsWith(n))!;
  const people = [
    ["María Pérez", "Llenador"], ["José Castillo", "Parafranero"], ["Rosa Aguilar", "Llenador"], ["Luis Mendoza", "Riego"],
    ["Pedro Romero", "Trasplante"], ["Carmen Vera", "Llenador"], ["Jorge Sánchez", "Fumigación"],
  ];
  const ids: { id: number; h: number; l: (typeof labores)[number] }[] = [];
  for (const [i, [name, lab]] of people.entries()) {
    const h = i < 5 ? h1.id : h2.id;
    const l = L(lab);
    const [w] = await db.insert(t.trabajadores).values({ haciendaId: h, name, defaultLaborId: l.id, cedula: `09${String(10000000 + i * 7919).slice(0, 8)}` }).$returningId();
    ids.push({ id: w.id, h, l });
  }
  for (let wk = 0; wk < 8; wk++) {
    const start = addDays(ws, -7 * wk);
    for (const w of ids) for (let d = 0; d < 6; d++) {
      const date = addDays(start, d);
      if (date > now || (w.id + d + wk) % 7 === 0) continue;
      await db.insert(t.asistencias).values({ trabajadorId: w.id, haciendaId: w.h, date, laborId: w.l.id, payType: w.l.payType, quantity: w.l.defaultQty, rate: w.l.rate });
    }
  }
  const pm: (typeof t.plantMovimientos.$inferInsert)[] = [];
  for (let m = 0; m < 6; m++) {
    const d = addDays(now, -30 * m - 3);
    pm.push({ haciendaId: h1.id, date: d, type: "entrada", variety: "Williams", quantity: 4000 + m * 350, party: "Laboratorio" });
    pm.push({ haciendaId: h1.id, date: d, type: "entrada", variety: "Gran Enano", quantity: 2500, party: "Laboratorio" });
    pm.push({ haciendaId: h1.id, date: addDays(d, 10), type: "salida", variety: "Williams", quantity: 3000 + m * 200, party: "Bananera El Oro" });
    pm.push({ haciendaId: h1.id, date: addDays(d, 5), type: "enferma", variety: "Williams", quantity: 40 + m * 8, lot: `L-${m + 1}`, description: "Hojas con manchas amarillas en los bordes, posible Sigatoka. Se separaron del lote." });
    pm.push({ haciendaId: h1.id, date: addDays(d, 6), type: "mutacion", variety: "Gran Enano", quantity: 12 + m, lot: `L-${m + 1}`, description: "Variación somaclonal: hojas angostas y enanismo marcado." });
    pm.push({ haciendaId: h1.id, date: addDays(d, 7), type: "descarte", variety: "Williams", quantity: 30 + m * 5 });
    pm.push({ haciendaId: h2.id, date: d, type: "entrada", variety: "Barraganete", quantity: 1500, party: "Laboratorio" });
    pm.push({ haciendaId: h2.id, date: addDays(d, 12), type: "salida", variety: "Barraganete", quantity: 1100, party: "Cliente varios" });
  }
  await db.insert(t.plantMovimientos).values(pm.filter((p) => p.date <= now));

  const [prov] = await db.insert(t.proveedores).values({ name: "Maquinarias del Sur S.A.", ruc: "0791234567001", category: "maquinaria", phone: "0991234567" }).$returningId();
  const [prov2] = await db.insert(t.proveedores).values({ name: "Alquiler Hnos. Torres", ruc: "0702345678001", category: "maquinaria" }).$returningId();
  const [cli] = await db.insert(t.clientes).values({ name: "Bananera El Oro", ruc: "0790011223001", phone: "072900111" }).$returningId();
  const [cli2] = await db.insert(t.clientes).values({ name: "Finca Don Ramón", ruc: "0705566778" }).$returningId();
  const [m1] = await db.insert(t.maquinas).values({ name: "Excavadora CAT 320", kind: "Excavadora", ownership: "propia", brandModel: "Caterpillar 320D", operator: "Ramiro Loor", color: "#f2c230" }).$returningId();
  const [m2] = await db.insert(t.maquinas).values({ name: "Excavadora Komatsu (alquilada)", kind: "Excavadora", ownership: "alquilada", proveedorId: prov.id, hourlyCost: 32, brandModel: "Komatsu PC200", color: "#1e88e5" }).$returningId();
  const tipos = await db.select().from(t.tiposTrabajo);
  await db.insert(t.proveedorPrecios).values([
    { proveedorId: prov.id, tipoTrabajoId: tipos[0].id, price: 32 }, { proveedorId: prov2.id, tipoTrabajoId: tipos[0].id, price: 30 },
  ]);
  await db.insert(t.clientePrecios).values({ clienteId: cli.id, tipoTrabajoId: tipos[0].id, price: 40 });
  for (let i = 0; i < 40; i++) {
    const date = addDays(now, -i);
    if (new Date(date + "T12:00:00Z").getUTCDay() === 0) continue;
    await db.insert(t.maquinaRegistros).values({ maquinaId: i % 3 === 0 ? m2.id : m1.id, date, hours: 6 + (i % 4), tipoTrabajoId: tipos[i % 2].id, clienteId: i % 2 ? cli.id : cli2.id, place: "Sector norte", fuel: 35 + (i % 5) * 4, food: 6, extra: i % 6 === 0 ? 20 : 0, extraDetail: i % 6 === 0 ? "Transporte de la máquina" : null });
  }
  await db.insert(t.ordenesTrabajo).values([
    { clienteId: cli.id, tipoTrabajoId: tipos[0].id, maquinaId: m1.id, date: addDays(now, -5), dueDate: addDays(now, 3), quantity: 20, unitPrice: 40, specialPrice: true, total: 800, status: "en_proceso" },
    { clienteId: cli2.id, tipoTrabajoId: tipos[1].id, maquinaId: m2.id, date: addDays(now, -12), quantity: 12, unitPrice: 40, total: 480, status: "terminada" },
  ]);
  const cats = await db.select().from(t.categorias);
  const C = (n: string) => cats.find((c) => c.name === n)!.id;
  for (let m = 0; m < 6; m++) {
    const d = addDays(now, -30 * m - 2);
    await db.insert(t.movimientos).values([
      { date: d, type: "ingreso", amount: 9800 + m * 600, categoriaId: C("Venta de plantas"), clienteId: cli.id, description: "Venta de plantas Williams" },
      { date: addDays(d, -4), type: "ingreso", amount: 2400 - m * 100, categoriaId: C("Trabajos de maquinaria"), clienteId: cli2.id, description: "Trabajos de excavación" },
      { date: addDays(d, -1), type: "egreso", amount: 1450 + m * 30, categoriaId: C("Combustible"), description: "Diésel del mes" },
      { date: addDays(d, -6), type: "egreso", amount: 2100, categoriaId: C("Compras e insumos"), description: "Fundas, sustrato y fertilizante" },
      { date: addDays(d, -8), type: "egreso", amount: 1800, categoriaId: C("Alquiler de maquinaria"), proveedorId: prov.id, description: "Alquiler excavadora Komatsu" },
      { date: addDays(d, -9), type: "egreso", amount: 120, categoriaId: C("Servicios básicos"), description: "Luz y agua" },
    ].filter((x) => x.date <= now));
  }
  await db.insert(t.eventos).values([
    { title: "Entrega de 3.000 plantas a Bananera El Oro", date: addDays(now, 2), kind: "entrega", time: "08:00" },
    { title: "Pago alquiler excavadora", date: addDays(now, 4), kind: "pago" },
    { title: "Cambio de aceite CAT 320", date: addDays(now, 9), kind: "mantenimiento" },
  ]);
  const users = await db.select().from(t.users);
  if (!users.length) {
    await db.insert(t.users).values({ name: "Administrador Demo", email: "demo@agromeristem.com", passwordHash: await bcrypt.hash("demo12345", 10) });
    console.log("✓ usuario demo: demo@agromeristem.com / demo12345");
  }
  console.log("✓ datos de ejemplo cargados");
}

(async () => {
  await runMigrations();
  await base();
  if (process.argv.includes("--demo")) await demo();
})().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => pool.end());
