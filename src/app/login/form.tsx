"use client";
import { useActionState } from "react";
import { login, type LoginState } from "../actions/auth";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="next" value={next} />
      <label className="block">
        <span className="label text-base">Correo</span>
        <input className="input text-lg" type="email" name="email" autoComplete="email" required autoFocus />
      </label>
      <label className="block">
        <span className="label text-base">Contraseña</span>
        <input className="input text-lg" type="password" name="password" autoComplete="current-password" required />
      </label>
      {state.error && <p className="rounded-xl bg-danger-soft px-4 py-3 text-base font-medium text-danger" role="alert">{state.error}</p>}
      <button className="btn btn-primary w-full text-lg" disabled={pending}>{pending ? "Entrando…" : "Entrar"}</button>
    </form>
  );
}
