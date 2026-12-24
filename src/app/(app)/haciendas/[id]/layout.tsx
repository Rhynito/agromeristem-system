import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { MapPin } from "lucide-react";
import { getHacienda } from "@/lib/queries/common";
import { PageHeader } from "@/components/ui";
import { HaciendaTabs } from "./tabs";

export default async function HaciendaLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const h = await getHacienda(Number(id));
  if (!h) notFound();
  return (
    <>
      <PageHeader
        back={{ href: "/haciendas", label: "Todas las haciendas" }}
        title={<span className="flex items-center gap-3"><span className="h-4 w-4 rounded-full" style={{ background: h.color }} />{h.name}</span>}
        subtitle={h.location ? <span className="inline-flex items-center gap-1"><MapPin className="h-4 w-4" />{h.location}{h.hectares ? ` · ${h.hectares} ha` : ""}</span> : undefined}
      />
      <HaciendaTabs id={h.id} />
      {children}
    </>
  );
}
