import { requireUser } from "@/lib/auth";
import { Card, Field, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/client";
import { saveCuenta } from "../actions";
import { logoutEverywhere } from "@/app/actions/auth";

export const metadata = { title: "Mi cuenta" };

export default async function CuentaPage() {
  const me = await requireUser();
  const opt = (name: string, value: string, label: string, current: string, sample?: string) => (
    <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-line px-4 py-3 has-[:checked]:border-primary has-[:checked]:bg-primary-soft">
      <input type="radio" name={name} value={value} defaultChecked={current === value} className="h-5 w-5 accent-[var(--primary)]" />
      <span className={sample}>{label}</span>
    </label>
  );
  return (
    <>
      <PageHeader title="Mi cuenta" subtitle={me.email} />
      <form action={saveCuenta} className="grid gap-6 lg:grid-cols-2">
        <Card title="Cómo se ve la plataforma">
          <fieldset className="mb-5">
            <legend className="label">Tamaño de letra</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {opt("fontScale", "normal", "Normal", me.fontScale, "text-base")}
              {opt("fontScale", "grande", "Grande", me.fontScale, "text-lg")}
              {opt("fontScale", "muy-grande", "Muy grande", me.fontScale, "text-xl")}
            </div>
          </fieldset>
          <fieldset>
            <legend className="label">Colores</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {opt("theme", "light", "☀️ Claro", me.theme)}
              {opt("theme", "dark", "🌙 Oscuro", me.theme)}
              {opt("theme", "system", "Automático", me.theme)}
            </div>
          </fieldset>
        </Card>
        <Card title="Mis datos">
          <div className="space-y-4">
            <Field label="Nombre"><input className="input" name="name" defaultValue={me.name} /></Field>
            <Field label="Contraseña actual" hint="Solo si quieres cambiar la contraseña."><input className="input" type="password" name="current" autoComplete="current-password" /></Field>
            <Field label="Nueva contraseña"><input className="input" type="password" name="password" autoComplete="new-password" minLength={8} /></Field>
          </div>
        </Card>
        <div className="lg:col-span-2"><SubmitButton className="btn btn-primary text-lg">Guardar</SubmitButton></div>
      </form>
      <form action={logoutEverywhere} className="card mt-6">
        <h2 className="card-title">Seguridad</h2>
        <p className="card-sub mb-4">Si perdiste un celular o entraste desde una computadora ajena, cierra la sesión en todos lados. Tendrás que volver a ingresar.</p>
        <SubmitButton className="btn btn-danger" pendingText="Cerrando…">Cerrar sesión en todos los dispositivos</SubmitButton>
      </form>
    </>
  );
}
