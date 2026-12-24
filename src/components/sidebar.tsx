"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useTransition, useEffect } from "react";
import {
  Home, CalendarDays, Sprout, Tractor, ClipboardList, Hammer, Wallet, ArrowLeftRight, FileText, Upload,
  Users, Truck, Tags, Shapes, UserCog, Menu, X, Sun, Moon, LogOut, Type, Plus,
} from "lucide-react";
import { Logo } from "./logo";
import { setPreferences } from "@/app/actions/prefs";
import { logout } from "@/app/actions/auth";

type Props = {
  user: { name: string; email: string; theme: string; fontScale: string };
  haciendas: { id: number; name: string; color: string }[];
};

const groups = [
  { title: null, items: [
    { href: "/", label: "Inicio", icon: Home },
    { href: "/calendario", label: "Calendario", icon: CalendarDays },
  ] },
  { title: "Maquinaria", items: [
    { href: "/maquinaria", label: "Máquinas", icon: Tractor },
    { href: "/maquinaria/ordenes", label: "Órdenes de trabajo", icon: ClipboardList },
    { href: "/maquinaria/tipos-trabajo", label: "Trabajos y precios", icon: Hammer },
  ] },
  { title: "Finanzas", items: [
    { href: "/finanzas", label: "Resumen", icon: Wallet },
    { href: "/finanzas/movimientos", label: "Movimientos", icon: ArrowLeftRight },
    { href: "/finanzas/facturas", label: "Facturas SRI", icon: FileText },
    { href: "/finanzas/importar", label: "Importar", icon: Upload },
  ] },
  { title: "Contactos", items: [
    { href: "/clientes", label: "Clientes", icon: Users },
    { href: "/proveedores", label: "Proveedores", icon: Truck },
  ] },
  { title: "Ajustes", items: [
    { href: "/ajustes/labores", label: "Labores y pagos", icon: Tags },
    { href: "/ajustes/categorias", label: "Categorías", icon: Shapes },
    { href: "/ajustes/usuarios", label: "Usuarios", icon: UserCog },
  ] },
];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  if (href === "/maquinaria" || href === "/finanzas") return pathname === href || (href === "/maquinaria" && /^\/maquinaria\/\d+/.test(pathname));
  return pathname === href || pathname.startsWith(href + "/");
}

function NavLink({ href, label, icon: Icon, active, onClick, dotColor }: { href: string; label: string; icon?: React.ComponentType<{ className?: string }>; active: boolean; onClick?: () => void; dotColor?: string }) {
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-base font-medium transition-colors ${active ? "bg-primary-soft text-primary" : "text-ink/80 hover:bg-surface-2 hover:text-ink"}`}
    >
      {Icon ? <Icon className="h-5 w-5 shrink-0" /> : <span className="dot ml-1 mr-1" style={{ background: dotColor }} />}
      <span className="truncate">{label}</span>
    </Link>
  );
}

export function Sidebar({ user, haciendas }: Props) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  useEffect(() => setOpen(false), [pathname]);

  const applyTheme = (theme: string) => {
    const h = document.documentElement;
    h.dataset.pref = theme;
    h.dataset.theme = theme === "system" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : theme;
    start(() => setPreferences({ theme }));
  };
  const applyFont = (fontScale: string) => {
    document.documentElement.dataset.font = fontScale;
    start(() => setPreferences({ fontScale }));
  };

  const initials = user.name.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  const isDark = user.theme === "dark";

  const content = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-4 pb-4 pt-5">
        <Logo size={40} />
        <div className="min-w-0">
          <p className="text-lg font-bold leading-tight text-ink">Agromeristem</p>
          <p className="text-sm text-muted">Administración</p>
        </div>
        <button className="btn-ghost btn btn-sm ml-auto lg:hidden" onClick={() => setOpen(false)} aria-label="Cerrar menú"><X className="h-5 w-5" /></button>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4" aria-label="Menú principal">
        <div className="space-y-1">
          {groups[0].items.map((i) => <NavLink key={i.href} {...i} active={isActive(pathname, i.href)} />)}
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between px-3">
            <Link href="/haciendas" className="text-sm font-semibold uppercase tracking-wide text-muted hover:text-ink">Haciendas</Link>
            <Link href="/haciendas?nueva=1" className="rounded-md p-1 text-muted hover:bg-surface-2 hover:text-ink" aria-label="Nueva hacienda"><Plus className="h-4 w-4" /></Link>
          </div>
          <div className="space-y-1">
            <NavLink href="/haciendas" label="Todas las haciendas" icon={Sprout} active={pathname === "/haciendas"} />
            {haciendas.map((h) => (
              <NavLink key={h.id} href={`/haciendas/${h.id}`} label={h.name} dotColor={h.color} active={pathname.startsWith(`/haciendas/${h.id}`)} />
            ))}
          </div>
        </div>

        {groups.slice(1).map((g) => (
          <div key={g.title}>
            <p className="mb-1 px-3 text-sm font-semibold uppercase tracking-wide text-muted">{g.title}</p>
            <div className="space-y-1">
              {g.items.map((i) => <NavLink key={i.href} {...i} active={isActive(pathname, i.href)} />)}
            </div>
          </div>
        ))}
      </nav>

      <div className="space-y-3 border-t border-line p-3">
        <div className="flex items-center gap-2" aria-label="Tamaño de letra">
          <Type className="h-5 w-5 text-muted" aria-hidden />
          <span className="sr-only">Tamaño de letra</span>
          {[["normal", "A", "text-sm"], ["grande", "A", "text-base"], ["muy-grande", "A", "text-xl"]].map(([v, l, cls]) => (
            <button
              key={v}
              onClick={() => applyFont(v)}
              className={`grid h-9 w-10 place-items-center rounded-lg border font-bold ${cls} ${user.fontScale === v ? "border-primary bg-primary-soft text-primary" : "border-line text-ink hover:bg-surface-2"}`}
              aria-pressed={user.fontScale === v}
              title={v === "normal" ? "Letra normal" : v === "grande" ? "Letra grande" : "Letra muy grande"}
            >{l}</button>
          ))}
          <button
            onClick={() => applyTheme(isDark ? "light" : "dark")}
            className="ml-auto grid h-9 w-10 place-items-center rounded-lg border border-line text-ink hover:bg-surface-2"
            title={isDark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
            aria-label={isDark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
            disabled={pending}
          >{isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}</button>
        </div>
        <div className="flex items-center gap-3 rounded-xl px-1">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary font-bold text-primary-ink">{initials}</span>
          <Link href="/ajustes/cuenta" className="min-w-0 flex-1 hover:underline">
            <p className="truncate text-base font-semibold text-ink">{user.name}</p>
            <p className="truncate text-sm text-muted">Mi cuenta</p>
          </Link>
          <form action={logout}>
            <button className="grid h-10 w-10 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-danger" title="Salir" aria-label="Salir"><LogOut className="h-5 w-5" /></button>
          </form>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-surface px-4 py-3 lg:hidden">
        <button className="btn btn-secondary btn-sm" onClick={() => setOpen(true)} aria-label="Abrir menú"><Menu className="h-5 w-5" /> Menú</button>
        <Logo size={32} />
        <span className="text-lg font-bold text-ink">Agromeristem</span>
      </header>
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-72 border-r border-line bg-surface lg:block">{content}</aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-80 max-w-[85vw] bg-surface shadow-xl">{content}</aside>
        </div>
      )}
    </>
  );
}
