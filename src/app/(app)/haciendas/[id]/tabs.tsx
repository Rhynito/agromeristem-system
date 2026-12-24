"use client";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Users, CalendarCheck, Wallet, Sprout } from "lucide-react";
import { Tabs } from "@/components/ui";

export function HaciendaTabs({ id }: { id: number }) {
  const path = usePathname();
  const base = `/haciendas/${id}`;
  const active = path.split("/")[3] ?? "resumen";
  return (
    <Tabs
      active={active}
      items={[
        { key: "resumen", href: base, label: "Resumen", icon: LayoutDashboard },
        { key: "personal", href: `${base}/personal`, label: "Personal", icon: Users },
        { key: "asistencia", href: `${base}/asistencia`, label: "Asistencia", icon: CalendarCheck },
        { key: "nomina", href: `${base}/nomina`, label: "Nómina", icon: Wallet },
        { key: "plantas", href: `${base}/plantas`, label: "Plantas", icon: Sprout },
      ]}
    />
  );
}
