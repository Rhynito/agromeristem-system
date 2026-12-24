"use client";
import { useActionState, useState } from "react";
import { Eye, EyeOff, Lock, Mail, TriangleAlert } from "lucide-react";
import { login, type LoginState } from "../actions/auth";

const field =
  "flex items-center gap-3 rounded-full border border-white/20 bg-white/10 p-1.5 pr-2 transition focus-within:border-[#f2c230]/80 focus-within:bg-white/15 focus-within:ring-2 focus-within:ring-[#f2c230]/30";
const iconCircle = "grid size-11 shrink-0 place-items-center rounded-full bg-white/90 text-[#1b4d1f]";
const inputCls = "min-w-0 flex-1 bg-transparent py-2 text-lg text-white placeholder:text-white/50 focus:outline-none";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  const [show, setShow] = useState(false);
  const [email, setEmail] = useState("");
  const [caps, setCaps] = useState(false);
  const checkCaps = (e: React.KeyboardEvent<HTMLInputElement>) => setCaps(e.getModifierState?.("CapsLock") ?? false);

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="next" value={next} />
      <label className="block">
        <span className="mb-2 block pl-4 text-base font-semibold text-white/90">Correo</span>
        <span className={field}>
          <span className={iconCircle}><Mail className="size-5" aria-hidden /></span>
          <input className={inputCls} type="email" name="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="tucorreo@ejemplo.com" required autoFocus />
        </span>
      </label>
      <label className="block">
        <span className="mb-2 block pl-4 text-base font-semibold text-white/90">Contraseña</span>
        <span className={field}>
          <span className={iconCircle}><Lock className="size-5" aria-hidden /></span>
          <input
            className={inputCls}
            type={show ? "text" : "password"}
            name="password"
            autoComplete="current-password"
            placeholder="Tu contraseña"
            required
            onKeyUp={checkCaps}
            onKeyDown={checkCaps}
            onBlur={() => setCaps(false)}
          />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className="grid size-11 shrink-0 place-items-center rounded-full text-white/80 hover:bg-white/15 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f2c230]"
            aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"}
            aria-pressed={show}
            title={show ? "Ocultar contraseña" : "Mostrar contraseña"}
          >
            {show ? <EyeOff className="size-6" aria-hidden /> : <Eye className="size-6" aria-hidden />}
          </button>
        </span>
        {caps && (
          <span className="mt-2 flex items-center gap-2 pl-4 text-base font-medium text-[#f2c230]">
            <TriangleAlert className="size-5" aria-hidden /> Las mayúsculas están activadas
          </span>
        )}
      </label>
      {state.error && (
        <p className="rounded-2xl border border-red-300/40 bg-red-500/20 px-4 py-3 text-base font-medium text-white" role="alert">
          {state.error}
        </p>
      )}
      <button
        className="mt-2 flex min-h-14 w-full items-center justify-center rounded-full bg-[#f2c230] text-lg font-bold text-[#1b3a1e] shadow-lg shadow-black/20 transition hover:bg-[#f7d258] focus:outline-none focus-visible:ring-4 focus-visible:ring-white/50 disabled:opacity-70"
        disabled={pending}
      >
        {pending ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
