import { requireUser } from "@/lib/auth";
import Link from "next/link";
import { listCategorias } from "@/lib/queries/common";
import { Badge, Card, Field, PageHeader, SWATCHES } from "@/components/ui";
import { ColorPicker, ConfirmButton, SubmitButton } from "@/components/client";
import { deleteCategoria, saveCategoria } from "../actions";

export const metadata = { title: "Categorías" };

export default async function CategoriasPage({ searchParams }: { searchParams: Promise<{ editar?: string }> }) {
  await requireUser();
  const sp = await searchParams;
  const cats = await listCategorias();
  const e = cats.find((c) => c.id === Number(sp.editar));
  const group = (type: string) => cats.filter((c) => c.type === type);
  return (
    <>
      <PageHeader title="Categorías de finanzas" subtitle="Sirven para agrupar los ingresos y gastos en los gráficos." />
      <div className="grid gap-6 xl:grid-cols-3">
        {(["egreso", "ingreso"] as const).map((type) => (
          <Card key={type} title={type === "egreso" ? "Gastos" : "Ingresos"}>
            <ul className="space-y-2">
              {group(type).map((c) => (
                <li key={c.id} className="flex items-center gap-2">
                  <Badge color={c.color}>{c.name}</Badge>
                  <form className="ml-auto flex gap-1">
                    <input type="hidden" name="id" value={c.id} />
                    <Link href={`?editar=${c.id}`} className="btn btn-ghost btn-sm">Editar</Link>
                    <ConfirmButton formAction={deleteCategoria} message={`¿Eliminar la categoría "${c.name}"?`}>Quitar</ConfirmButton>
                  </form>
                </li>
              ))}
            </ul>
          </Card>
        ))}
        <Card title={e ? "Editar categoría" : "Nueva categoría"}>
          <form action={saveCategoria} className="space-y-4" key={e?.id ?? "n"}>
            {e && <input type="hidden" name="id" value={e.id} />}
            <Field label="Nombre *"><input className="input" name="name" defaultValue={e?.name} required /></Field>
            <Field label="Tipo"><select className="input" name="type" defaultValue={e?.type ?? "egreso"}><option value="egreso">Gasto</option><option value="ingreso">Ingreso</option></select></Field>
            <div><span className="label">Color</span><ColorPicker name="color" defaultValue={e?.color ?? SWATCHES[0]} swatches={SWATCHES} /></div>
            <SubmitButton>Guardar</SubmitButton>
          </form>
        </Card>
      </div>
    </>
  );
}
