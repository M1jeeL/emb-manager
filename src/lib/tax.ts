/**
 * Documento tributario (Chile) y cálculo del IVA.
 * Debe coincidir con OrdersService.computeTotals en la API.
 */
export type TaxDocumentType = "NONE" | "BOLETA" | "FACTURA";

export const VAT_RATE = 0.19;

export const TAX_DOCUMENT_LABELS: Record<TaxDocumentType, string> = {
  NONE: "Sin documento",
  BOLETA: "Boleta",
  FACTURA: "Factura",
};

export const TAX_DOCUMENT_HINTS: Record<TaxDocumentType, string> = {
  NONE: "Se cobra el valor ingresado, sin IVA",
  BOLETA: "El valor ingresado incluye IVA",
  FACTURA: "Se suma 19 % de IVA al valor neto",
};

/** subtotal y descuento son los valores ingresados en el pedido. */
export function computeTaxTotals(subtotal: number, discount: number, type: TaxDocumentType) {
  const base = Math.max(0, subtotal - discount);

  if (type === "FACTURA") {
    const tax = Math.round(base * VAT_RATE);
    return { net: base, tax, total: base + tax };
  }

  if (type === "BOLETA") {
    const net = Math.round(base / (1 + VAT_RATE));
    return { net, tax: base - net, total: base };
  }

  return { net: base, tax: 0, total: base };
}

/** Boleta o factura aceptada y aún no emitida en el SII. */
export function isTaxDocumentPending(order: {
  taxDocumentType?: TaxDocumentType;
  taxDocumentIssuedAt?: string | null;
  status: string;
}) {
  return (
    Boolean(order.taxDocumentType) &&
    order.taxDocumentType !== "NONE" &&
    !order.taxDocumentIssuedAt &&
    order.status !== "QUOTE" &&
    order.status !== "CANCELLED"
  );
}
