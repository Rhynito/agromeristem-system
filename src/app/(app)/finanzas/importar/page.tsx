import { requireUser } from "@/lib/auth";
import { FileText, Landmark } from "lucide-react";
import { Card, PageHeader } from "@/components/ui";
import { SubmitButton } from "@/components/client";
import { importSri } from "../actions";
import { BankImport } from "./bank-import";

export const metadata = { title: "Importar" };

export default async function ImportarPage() {
  await requireUser();
  return (
    <>
      <PageHeader title="Importar" subtitle="Trae las facturas del SRI y los movimientos del banco para no escribir todo a mano." />
      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Facturas del SRI" icon={FileText}>
          <ol className="mb-5 list-decimal space-y-1 pl-5 text-base text-muted">
            <li>Entra a <b>srienlinea.sri.gob.ec</b> › Facturación electrónica › <b>Comprobantes electrónicos recibidos</b>.</li>
            <li>Elige el mes y pulsa <b>Descargar reporte</b> (archivo .txt), o descarga los <b>XML</b> de cada factura.</li>
            <li>Súbelos aquí. Puedes elegir varios a la vez. Las facturas repetidas se saltan solas.</li>
          </ol>
          <form action={importSri} encType="multipart/form-data" className="space-y-4">
            <input type="file" name="files" multiple accept=".xml,.txt" className="input" required />
            <label className="flex items-center gap-3"><input type="checkbox" name="createMovements" defaultChecked className="h-5 w-5 accent-[var(--primary)]" /> Registrar cada factura como gasto (o ingreso) en Movimientos</label>
            <label className="flex items-center gap-3"><input type="checkbox" name="keepXml" defaultChecked className="h-5 w-5 accent-[var(--primary)]" /> Guardar una copia del XML</label>
            <p className="text-sm text-muted">Consejo: si importas las facturas, no registres a mano el mismo gasto ni lo importes del banco con otra categoría, para no contarlo dos veces.</p>
            <SubmitButton pendingText="Importando…">Importar facturas</SubmitButton>
          </form>
        </Card>
        <Card title="Movimientos del banco" icon={Landmark}>
          <BankImport />
        </Card>
      </div>
    </>
  );
}
