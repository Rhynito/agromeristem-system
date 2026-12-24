import { XMLParser } from "fast-xml-parser";

export type Comprobante = {
  claveAcceso: string;
  docType: string;
  number: string | null;
  issueDate: string; // YYYY-MM-DD
  issuerRuc: string;
  issuerName: string;
  buyerId: string | null;
  buyerName: string | null;
  subtotal: number;
  iva: number;
  total: number;
};

const DOC_TYPES: Record<string, string> = { "01": "Factura", "03": "Liquidación de compra", "04": "Nota de crédito", "05": "Nota de débito", "07": "Retención" };

const n = (v: unknown) => {
  const x = Number(String(v ?? "0").replace(",", "."));
  return Number.isFinite(x) ? Math.round(x * 100) / 100 : 0;
};

/** "23/12/2026" -> "2026-12-23" */
export function sriDate(s: string) {
  const m = String(s).trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  const iso = String(s).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return iso ? `${iso[1]}-${iso[2]}-${iso[3]}` : "";
}

/** Lee la clave de acceso (49 dígitos) para sacar fecha, RUC, tipo y número aunque falten datos. */
export function decodeClave(clave: string) {
  if (!/^\d{49}$/.test(clave)) return null;
  return {
    issueDate: `${clave.slice(4, 8)}-${clave.slice(2, 4)}-${clave.slice(0, 2)}`,
    docType: DOC_TYPES[clave.slice(8, 10)] ?? "Comprobante",
    issuerRuc: clave.slice(10, 23),
    number: `${clave.slice(24, 27)}-${clave.slice(27, 30)}-${clave.slice(30, 39)}`,
  };
}

const parser = new XMLParser({ ignoreAttributes: true, parseTagValue: false, trimValues: true, processEntities: true });

/** Interpreta un XML de comprobante electrónico del SRI (con o sin la envoltura de autorización). */
export function parseSriXml(xml: string): Comprobante {
  let doc = parser.parse(xml);
  const aut = doc.autorizacion ?? doc.RespuestaAutorizacionComprobante?.autorizaciones?.autorizacion;
  if (aut?.comprobante) doc = parser.parse(String(aut.comprobante));
  const rootKey = ["factura", "notaCredito", "notaDebito", "liquidacionCompra", "comprobanteRetencion"].find((k) => doc[k]);
  if (!rootKey) throw new Error("No parece un comprobante del SRI");
  const root = doc[rootKey];
  const it = root.infoTributaria ?? {};
  const info = root.infoFactura ?? root.infoNotaCredito ?? root.infoNotaDebito ?? root.infoLiquidacionCompra ?? root.infoCompRetencion ?? {};
  const taxes = info.totalConImpuestos?.totalImpuesto ?? info.impuestos?.impuesto ?? [];
  const list = Array.isArray(taxes) ? taxes : [taxes];
  const iva = list.filter((x: { codigo?: string }) => String(x?.codigo) === "2").reduce((a: number, x: { valor?: string }) => a + n(x.valor), 0);
  const total = n(info.importeTotal ?? info.valorModificacion ?? info.valorTotal);
  const subtotal = n(info.totalSinImpuestos ?? total - iva);
  const clave = String(it.claveAcceso ?? aut?.numeroAutorizacion ?? "");
  return {
    claveAcceso: clave,
    docType: DOC_TYPES[String(it.codDoc)] ?? "Comprobante",
    number: it.estab ? `${it.estab}-${it.ptoEmi}-${it.secuencial}` : null,
    issueDate: sriDate(info.fechaEmision ?? "") || decodeClave(clave)?.issueDate || "",
    issuerRuc: String(it.ruc ?? ""),
    issuerName: String(it.razonSocial ?? it.nombreComercial ?? ""),
    buyerId: info.identificacionComprador ? String(info.identificacionComprador) : info.identificacionSujetoRetenido ? String(info.identificacionSujetoRetenido) : null,
    buyerName: info.razonSocialComprador ? String(info.razonSocialComprador) : null,
    subtotal, iva: Math.round(iva * 100) / 100, total,
  };
}

/** Interpreta el reporte TXT de "Comprobantes electrónicos recibidos" que se descarga del portal del SRI. */
export function parseSriTxt(text: string): Comprobante[] {
  const lines = text.replace(/\r/g, "").split("\n").filter((l) => l.trim());
  const hi = lines.findIndex((l) => /RUC_EMISOR/i.test(l));
  if (hi < 0) throw new Error("No se encontró la cabecera del reporte del SRI (RUC_EMISOR…)");
  const header = lines[hi].split("\t").map((h) => h.trim().toUpperCase());
  const col = (name: string) => header.indexOf(name);
  const out: Comprobante[] = [];
  let buffer: string[] = [];
  for (const line of lines.slice(hi + 1)) {
    buffer = buffer.length ? [...buffer.slice(0, -1), buffer[buffer.length - 1] + line.split("\t")[0], ...line.split("\t").slice(1)] : line.split("\t");
    if (buffer.length < header.length - 1) continue; // el SRI a veces parte una fila en dos líneas
    const row = buffer;
    buffer = [];
    const get = (name: string) => (col(name) >= 0 ? (row[col(name)] ?? "").trim() : "");
    const clave = (get("CLAVE_ACCESO") || row.find((c) => /^\d{49}$/.test(c.trim())) || "").trim();
    const dec = decodeClave(clave);
    if (!dec) continue;
    const total = n(get("IMPORTE_TOTAL"));
    const iva = n(get("IVA"));
    out.push({
      claveAcceso: clave,
      docType: get("COMPROBANTE") || dec.docType,
      number: get("SERIE_COMPROBANTE") || dec.number,
      issueDate: sriDate(get("FECHA_EMISION")) || dec.issueDate,
      issuerRuc: get("RUC_EMISOR") || dec.issuerRuc,
      issuerName: get("RAZON_SOCIAL_EMISOR"),
      buyerId: get("IDENTIFICACION_RECEPTOR") || null,
      buyerName: null,
      subtotal: n(get("VALOR_SIN_IMPUESTOS")) || Math.round((total - iva) * 100) / 100,
      iva, total,
    });
  }
  return out;
}
