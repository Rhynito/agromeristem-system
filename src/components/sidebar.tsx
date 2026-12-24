"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useTransition, useEffect, useRef } from "react";
import {
  Home, CalendarDays, Sprout, Tractor, ClipboardList, Hammer, Wallet, ArrowLeftRight, FileText, Upload,
  Users, Truck, Tags, Shapes, UserCog, Menu, X, Sun, Moon, LogOut, Plus, Settings, MonitorSmartphone, Check,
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
  useEffect(() => setOpen(false), [pathname]);

  const initials = user.name.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();

  const content = (
    <div className="flex h-full flex-col">
      <div className="relative flex items-center gap-3 px-4 pb-4 pt-5">
        <Logo size={40} />
        <div className="min-w-0">
          <p className="text-lg font-bold leading-tight text-ink">Agromeristem</p>
          <p className="text-sm text-muted">Administración</p>
        </div>
        <div className="ml-auto flex items-center gap-1">
          <SettingsMenu theme={user.theme} fontScale={user.fontScale} panelClass="left-3 right-3 top-[calc(100%-0.5rem)]" />
          <button className="btn-ghost btn btn-sm lg:hidden" onClick={() => setOpen(false)} aria-label="Cerrar menú"><X className="h-5 w-5" /></button>
        </div>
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
        <div className="ml-auto"><SettingsMenu theme={user.theme} fontScale={user.fontScale} panelClass="right-3 top-full mt-1 w-80 max-w-[calc(100vw-1.5rem)]" /></div>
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

const THEMES = [
  { v: "light", label: "Claro", icon: Sun },
  { v: "dark", label: "Oscuro", icon: Moon },
  { v: "system", label: "Automático", icon: MonitorSmartphone },
];
const FONTS = [
  { v: "normal", label: "Normal", cls: "text-sm" },
  { v: "grande", label: "Grande", cls: "text-lg" },
  { v: "muy-grande", label: "Muy grande", cls: "text-2xl" },
];

/** Tuerquita con el modo claro/oscuro y el tamaño de letra. */
function SettingsMenu({ theme: initialTheme, fontScale: initialFont, panelClass }: { theme: string; fontScale: string; panelClass: string }) {
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState(initialTheme);
  const [font, setFont] = useState(initialFont);
  const [, start] = useTransition();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  const applyTheme = (v: string) => {
    const h = document.documentElement;
    h.dataset.pref = v;
    h.dataset.theme = v === "system" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : v;
    setTheme(v);
    start(() => setPreferences({ theme: v }));
  };
  const applyFont = (v: string) => {
    document.documentElement.dataset.font = v;
    setFont(v);
    start(() => setPreferences({ fontScale: v }));
  };

  const option = (active: boolean) =>
    `flex flex-1 flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-sm font-semibold transition-colors ${active ? "border-primary bg-primary-soft text-primary" : "border-line text-ink hover:bg-surface-2"}`;

  return (
    <div ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`grid h-10 w-10 place-items-center rounded-xl border text-ink transition-colors ${open ? "border-primary bg-primary-soft text-primary" : "border-line hover:bg-surface-2"}`}
        aria-label="Configuración de pantalla"
        aria-expanded={open}
        title="Configuración: modo claro u oscuro y tamaño de letra"
      >
        <Settings className="h-5 w-5" />
      </button>
      {open && (
        <div role="dialog" aria-label="Configuración de pantalla" className={`absolute z-50 ${panelClass} rounded-2xl border border-line bg-surface p-4 shadow-xl`}>
          <p className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">Pantalla</p>
          <div className="flex gap-2">
            {THEMES.map(({ v, label, icon: Icon }) => (
              <button key={v} type="button" onClick={() => applyTheme(v)} className={option(theme === v)} aria-pressed={theme === v}>
                <Icon className="h-5 w-5" />{label}
              </button>
            ))}
          </div>
          <p className="mb-2 mt-4 text-sm font-semibold uppercase tracking-wide text-muted">Tamaño de letra</p>
          <div className="flex gap-2">
            {FONTS.map(({ v, label, cls }) => (
              <button key={v} type="button" onClick={() => applyFont(v)} className={option(font === v)} aria-pressed={font === v}>
                <span className={`font-bold leading-none ${cls}`}>A</span>{label}
              </button>
            ))}
          </div>
          <p className="mt-4 flex items-center gap-1.5 text-sm text-muted"><Check className="h-4 w-4 text-primary" /> Se guarda en tu cuenta.</p>
        </div>
      )}
    </div>
  );
}
