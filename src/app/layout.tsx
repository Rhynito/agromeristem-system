import type { Metadata, Viewport } from "next";
import "./globals.css";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: { default: "Agromeristem", template: "%s · Agromeristem" },
  description: "Plataforma interna de Agromeristem",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#2e7d32" };

// Aplica el tema "automático" antes de pintar para evitar parpadeos.
const themeScript = `(function(){try{var h=document.documentElement;if(h.dataset.pref==="system"){h.dataset.theme=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";}}catch(e){}})();`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser().catch(() => null);
  const pref = user?.theme ?? "light";
  return (
    <html lang="es" data-pref={pref} data-theme={pref === "dark" ? "dark" : "light"} data-font={user?.fontScale ?? "normal"} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
