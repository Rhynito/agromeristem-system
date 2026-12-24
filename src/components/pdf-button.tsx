"use client";
import { useState } from "react";
import { FileDown } from "lucide-react";

/** Botón que carga el generador de PDF solo cuando se pulsa. */
export function PdfButton({ onClick, label = "Descargar PDF", className = "btn btn-secondary" }: { onClick: () => Promise<void> | void; label?: string; className?: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className={className}
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try { await onClick(); } finally { setBusy(false); }
      }}
    >
      <FileDown className="h-5 w-5" /> {busy ? "Preparando…" : label}
    </button>
  );
}
