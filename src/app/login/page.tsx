import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { LoginForm } from "./form";
import { Logo } from "@/components/logo";

export const metadata = { title: "Ingresar" };

/** Hojas de banano difuminadas para el fondo. */
function Leaves() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute -left-40 -top-40 size-[34rem] rounded-full bg-[#3f9d45]/40 blur-3xl" />
      <div className="absolute -right-32 top-1/4 size-[28rem] rounded-full bg-[#f2c230]/20 blur-3xl" />
      <div className="absolute -bottom-48 left-1/3 size-[36rem] rounded-full bg-[#2e7d32]/45 blur-3xl" />
      <svg className="absolute -bottom-24 -left-24 w-[32rem] opacity-30 blur-[2px]" viewBox="0 0 200 200">
        <path d="M20 200C30 120 75 55 175 15 120 70 92 125 88 200" fill="#4caf50" />
        <path d="M88 200c0-70 20-120 70-160" stroke="#1b4d1f" strokeWidth="2" fill="none" />
      </svg>
      <svg className="absolute -right-20 -top-16 w-[26rem] rotate-180 opacity-25 blur-[3px]" viewBox="0 0 200 200">
        <path d="M20 200C30 120 75 55 175 15 120 70 92 125 88 200" fill="#66bb6a" />
      </svg>
      <svg className="absolute -right-10 bottom-10 w-72 -rotate-12 opacity-20 blur-[1px]" viewBox="0 0 200 200">
        <path d="M60 195c20-50 55-90 120-110-40 35-65 70-75 110" fill="#81c784" />
      </svg>
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_30%,rgba(0,0,0,0.45)_100%)]" />
    </div>
  );
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; expirada?: string }> }) {
  if (await getCurrentUser()) redirect("/");
  const { next, expirada } = await searchParams;
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#0d2410] via-[#16391a] to-[#0a1a0c] px-4 py-10">
      <Leaves />
      <div className="relative w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="rounded-2xl shadow-2xl shadow-black/40"><Logo size={72} /></div>
          <h1 className="mt-5 text-4xl font-bold tracking-tight text-white">Agromeristem</h1>
          <p className="mt-2 text-lg text-white/75">Ingresa para administrar las haciendas</p>
        </div>
        {expirada && (
          <p className="mb-4 rounded-2xl border border-[#f2c230]/40 bg-[#f2c230]/15 px-4 py-3 text-base text-white">Tu sesión se cerró. Vuelve a ingresar.</p>
        )}
        <div className="rounded-3xl border border-white/15 bg-white/[0.07] p-5 shadow-2xl shadow-black/30 backdrop-blur-xl sm:p-8">
          <LoginForm next={next ?? ""} />
        </div>
        <p className="mt-6 text-center text-sm text-white/50">Acceso solo para personal autorizado</p>
      </div>
    </main>
  );
}
