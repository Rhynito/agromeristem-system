import { cookies } from "next/headers";
import { asc, eq } from "drizzle-orm";
import { db, t } from "@/db";
import { requireUser } from "@/lib/auth";
import { Sidebar } from "@/components/sidebar";
import { Flash } from "@/components/client";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const haciendas = await db.select({ id: t.haciendas.id, name: t.haciendas.name, color: t.haciendas.color })
    .from(t.haciendas).where(eq(t.haciendas.active, true)).orderBy(asc(t.haciendas.name));
  const flash = (await cookies()).get("flash")?.value;
  return (
    <div className="min-h-screen">
      <Sidebar user={{ name: user.name, email: user.email, theme: user.theme, fontScale: user.fontScale }} haciendas={haciendas} />
      <main className="lg:pl-72">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</div>
      </main>
      <Flash raw={flash} />
    </div>
  );
}
