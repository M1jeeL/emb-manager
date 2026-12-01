/**
 * Arma el detalle de una boleta/factura a partir de los pedidos, listo
 * para copiar en el formulario del SII. Los montos deben coincidir con
 * BillingService.documentTotals en la API.
 */
import type { BillableDocumentType, BillingOrder } from "../types";
import { computeTaxTotals } from "./tax";

export type LineMode = "order" | "detail" | "single";

export const LINE_MODES: Array<{ value: LineMode; label: string; hint: string }> = [
  { value: "order", label: "Por pedido", hint: "Una línea por cada pedido" },
  { value: "detail", label: "Detallado", hint: "Una línea por bordado y prenda" },
  { value: "single", label: "Una línea", hint: "Todo en una sola línea" },
];

export interface DocumentLine {
  key: string;
  name: string;
  quantity: number;
  unitPrice: number;
  amount: number;
}

const base = (order: BillingOrder) => Number(order.subtotal) - Number(order.discount);

/** Resumen corto del pedido: "17 Polera piqué (fam)". */
export function orderSummary(order: BillingOrder) {
  if (order.items.length === 0) return "Sin detalle";
  return order.items
    .map((item) => {
      const logos = [...new Set(item.logos.map((logo) => logo.logoName))].join(", ");
      return `${item.quantity} ${item.garment.name}${logos ? ` (${logos})` : ""}`;
    })
    .join(" · ");
}

function joinOrderNumbers(orders: BillingOrder[]) {
  const numbers = orders.map((order) => `#${order.orderNumber}`);
  return numbers.length === 1 ? `pedido ${numbers[0]}` : `pedidos ${numbers.join(", ")}`;
}

export function buildDocumentLines(orders: BillingOrder[], mode: LineMode) {
  const discount = orders.reduce((sum, order) => sum + Number(order.discount), 0);

  if (mode === "single") {
    const amount = orders.reduce((sum, order) => sum + base(order), 0);
    return {
      lines: [
        {
          key: "single",
          name: `Servicio de bordado, ${joinOrderNumbers(orders)}`,
          quantity: 1,
          unitPrice: amount,
          amount,
        },
      ],
      globalDiscount: 0,
    };
  }

  if (mode === "order") {
    return {
      lines: orders.map((order) => ({
        key: order.id,
        name: `Bordado pedido #${order.orderNumber}: ${orderSummary(order)}`,
        quantity: 1,
        unitPrice: base(order),
        amount: base(order),
      })),
      globalDiscount: 0,
    };
  }

  // Detallado: agrupa por bordado + prenda + precio entre todos los pedidos.
  const grouped = new Map<string, DocumentLine>();

  for (const order of orders) {
    let covered = 0;

    for (const item of order.items) {
      for (const logo of item.logos) {
        const unitPrice = Number(logo.unitPrice);
        const key = `${logo.logoName}|${item.garment.name}|${unitPrice}`;
        const line = grouped.get(key) ?? {
          key,
          name: `Bordado ${logo.logoName} en ${item.garment.name}`,
          quantity: 0,
          unitPrice,
          amount: 0,
        };
        line.quantity += logo.quantity;
        line.amount += unitPrice * logo.quantity;
        covered += unitPrice * logo.quantity;
        grouped.set(key, line);
      }
    }

    // Resguardo: si algún monto del pedido no sale de los bordados, se agrega aparte.
    const difference = Math.round(Number(order.subtotal) - covered);
    if (difference !== 0) {
      grouped.set(`extra-${order.id}`, {
        key: `extra-${order.id}`,
        name: `Otros cargos pedido #${order.orderNumber}`,
        quantity: 1,
        unitPrice: difference,
        amount: difference,
      });
    }
  }

  return { lines: [...grouped.values()], globalDiscount: discount };
}

/** Totales del documento: el IVA se calcula sobre el total, no pedido a pedido. */
export function documentTotals(orders: BillingOrder[], type: BillableDocumentType) {
  const subtotal = orders.reduce((sum, order) => sum + Number(order.subtotal), 0);
  const discount = orders.reduce((sum, order) => sum + Number(order.discount), 0);
  return computeTaxTotals(subtotal, discount, type);
}

/** Total que suman hoy los pedidos (antes de agruparlos en el documento). */
export function currentOrdersTotal(orders: BillingOrder[]) {
  return orders.reduce((sum, order) => sum + Number(order.total), 0);
}

export function documentTypeFor(orders: BillingOrder[], hasTaxId: boolean): BillableDocumentType {
  const types = new Set(orders.map((order) => order.taxDocumentType));
  if (types.size === 1 && (types.has("FACTURA") || types.has("BOLETA"))) {
    return types.has("FACTURA") && !hasTaxId ? "BOLETA" : ([...types][0] as BillableDocumentType);
  }
  return hasTaxId ? "FACTURA" : "BOLETA";
}

/** Pedido listo para facturar por defecto: entregado o listo, y con detalle. */
export function isReadyToBill(order: BillingOrder) {
  return order.items.length > 0 && (order.status === "READY" || order.status === "DELIVERED");
}

export function todayInChile() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago" }).format(new Date());
}

export function formatCLP(value: number | string) {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(Number(value));
}

/** Número sin formato para pegar en campos numéricos del SII. */
export function plainNumber(value: number) {
  return String(Math.round(value));
}
