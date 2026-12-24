import { LoginForm } from "./form";
import { Logo } from "@/components/logo";

export const metadata = { title: "Ingresar" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <main className="grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <Logo size={64} />
          <h1 className="mt-4 text-3xl font-bold text-ink">Agromeristem</h1>
          <p className="mt-1 text-lg text-muted">Ingresa para administrar las haciendas</p>
        </div>
        <div className="card p-7">
          <LoginForm next={next ?? ""} />
        </div>
      </div>
    </main>
  );
}
