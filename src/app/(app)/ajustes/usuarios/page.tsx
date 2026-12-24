import Link from "next/link";
import { asc } from "drizzle-orm";
import { db, t } from "@/db";
import { requireUser } from "@/lib/auth";
import { Badge, Card, Field, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/client";
import { saveUsuario } from "../actions";

export const metadata = { title: "Usuarios" };

export default async function UsuariosPage({ searchParams }: { searchParams: Promise<{ editar?: string }> }) {
  const me = await requireUser();
  const sp = await searchParams;
  const users = await db.select().from(t.users).orderBy(asc(t.users.name));
  const e = users.find((u) => u.id === Number(sp.editar));
  return (
    <>
      <PageHeader title="Usuarios" subtitle="Por ahora todas las cuentas son de administrador (pueden ver y cambiar todo)." />
      <div className="grid gap-6 xl:grid-cols-3">
        <Card title="Cuentas" className="xl:col-span-2">
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Nombre</th><th>Correo</th><th>Estado</th><th>Último ingreso</th><th></th></tr></thead>
              <tbody>{users.map((u) => (
                <tr key={u.id}>
                  <td className="font-semibold">{u.name}{u.id === me.id && <span className="ml-2 text-sm text-muted">(tú)</span>}</td>
                  <td>{u.email}</td>
                  <td>{u.active ? <Badge tone="green">Activo</Badge> : <Badge tone="red">Bloqueado</Badge>}</td>
                  <td className="text-sm text-muted">{u.lastLoginAt ? String(u.lastLoginAt).slice(0, 16).replace("T", " ") : "Nunca"}</td>
                  <td className="text-right"><Link href={`?editar=${u.id}`} className="btn btn-ghost btn-sm">Editar</Link></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </Card>
        <Card title={e ? `Editar: ${e.name}` : "Nuevo administrador"}>
          <form action={saveUsuario} className="space-y-4" key={e?.id ?? "n"}>
            {e && <input type="hidden" name="id" value={e.id} />}
            <Field label="Nombre *"><input className="input" name="name" defaultValue={e?.name} required /></Field>
            <Field label="Correo *"><input className="input" type="email" name="email" defaultValue={e?.email} required /></Field>
            <Field label={e ? "Nueva contraseña (dejar vacío para no cambiar)" : "Contraseña *"} hint="Mínimo 8 caracteres."><input className="input" type="password" name="password" autoComplete="new-password" minLength={8} required={!e} /></Field>
            {e && e.id !== me.id && <label className="flex items-center gap-3"><input type="checkbox" name="active" defaultChecked={e.active} className="h-5 w-5 accent-[var(--primary)]" /> Puede ingresar</label>}
            <div className="flex gap-2"><SubmitButton>{e ? "Guardar" : "Crear cuenta"}</SubmitButton>{e && <Link href="?" className="btn btn-secondary">Cancelar</Link>}</div>
          </form>
        </Card>
      </div>
    </>
  );
}
