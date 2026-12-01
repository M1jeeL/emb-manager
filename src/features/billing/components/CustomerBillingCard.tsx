import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertTriangle, ChevronRight } from "lucide-react";

import type { BillingPendingGroup } from "../../../types";
import { TAX_DOCUMENT_LABELS } from "../../../lib/tax";
import { formatRut } from "../../../lib/utils";
import { formatCLP, isReadyToBill, orderSummary } from "../../../lib/billingLines";

const STATUS_LABELS: Record<string, string> = {
  PENDING: "Pendiente",
  IN_PROGRESS: "En producción",
  READY: "Listo",
  DELIVERED: "Entregado",
};

interface CustomerBillingCardProps {
  group: BillingPendingGroup;
}

/**
 * Pedidos de un cliente pendientes de boleta/factura. Vienen marcados los
 * listos y entregados; se preparan todos en un solo documento.
 */
export function CustomerBillingCard({ group }: CustomerBillingCardProps) {
  const navigate = useNavigate();
  const { customer, orders } = group;

  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(orders.filter(isReadyToBill).map((order) => order.id)),
  );

  const selectedOrders = orders.filter((order) => selected.has(order.id));
  const selectedTotal = selectedOrders.reduce((sum, order) => sum + Number(order.total), 0);
  const billable = orders.filter((order) => order.items.length > 0);
  const allSelected = billable.length > 0 && billable.every((order) => selected.has(order.id));
  const wantsFactura = orders.some((order) => order.taxDocumentType === "FACTURA");
  const missingTaxId = wantsFactura && !customer.taxId;

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function prepare() {
    const ids = selectedOrders.map((order) => order.id).join(",");
    navigate(`/billing/issue?orderIds=${ids}`);
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <header className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <Link to={`/customers/${customer.id}`} className="font-semibold text-slate-900 hover:underline">
            {customer.companyName || customer.name}
          </Link>
          <p className="truncate text-sm text-slate-500">
            {customer.taxId ? `RUT ${formatRut(customer.taxId)}` : "Sin RUT"}
            {customer.companyName && customer.companyName !== customer.name ? ` · ${customer.name}` : ""}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-bold text-slate-950">{formatCLP(group.total)}</p>
          <p className="text-xs text-slate-500">
            {orders.length} {orders.length === 1 ? "pedido" : "pedidos"}
          </p>
        </div>
      </header>

      {missingTaxId && (
        <p className="flex items-center gap-2 bg-red-50 px-4 py-2 text-sm text-red-700 sm:px-5">
          <AlertTriangle size={16} className="shrink-0" aria-hidden="true" />
          <span>
            Falta el RUT para emitir factura.{" "}
            <Link to={`/customers/${customer.id}`} className="font-semibold underline">
              Completar ficha
            </Link>
          </span>
        </p>
      )}

      {billable.length > 1 && (
        <label className="flex cursor-pointer items-center gap-3 border-b border-slate-100 px-4 py-2 text-sm text-slate-600 sm:px-5">
          <input
            type="checkbox"
            checked={allSelected}
            onChange={() =>
              setSelected(allSelected ? new Set() : new Set(billable.map((order) => order.id)))
            }
            className="h-5 w-5 rounded border-slate-300"
          />
          Seleccionar todos
        </label>
      )}

      <ul className="divide-y divide-slate-100">
        {orders.map((order) => {
          const noDetail = order.items.length === 0;
          return (
            <li key={order.id}>
              <label
                className={`flex items-start gap-3 px-4 py-3 sm:px-5 ${
                  noDetail ? "cursor-not-allowed opacity-60" : "cursor-pointer hover:bg-slate-50"
                }`}
              >
                <input
                  type="checkbox"
                  checked={selected.has(order.id)}
                  disabled={noDetail}
                  onChange={() => toggle(order.id)}
                  className="mt-0.5 h-5 w-5 shrink-0 rounded border-slate-300"
                  aria-label={`Incluir pedido #${order.orderNumber}`}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-semibold text-slate-900">#{order.orderNumber}</span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                      {STATUS_LABELS[order.status] ?? order.status}
                    </span>
                    <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-800">
                      {TAX_DOCUMENT_LABELS[order.taxDocumentType]}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-sm text-slate-500">
                    {noDetail ? (
                      <Link to={`/orders/${order.id}`} className="font-medium text-amber-700 underline">
                        Falta registrar el detalle
                      </Link>
                    ) : (
                      orderSummary(order)
                    )}
                  </p>
                </div>
                <span className="shrink-0 text-sm font-semibold text-slate-800">{formatCLP(order.total)}</span>
              </label>
            </li>
          );
        })}
      </ul>

      <footer className="border-t border-slate-100 bg-slate-50 px-4 py-3 sm:px-5">
        <button
          type="button"
          onClick={prepare}
          disabled={selectedOrders.length === 0}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-40"
        >
          {selectedOrders.length === 0
            ? "Selecciona pedidos"
            : `Preparar documento · ${selectedOrders.length} ${selectedOrders.length === 1 ? "pedido" : "pedidos"} · ${formatCLP(selectedTotal)}`}
          {selectedOrders.length > 0 && <ChevronRight size={18} aria-hidden="true" />}
        </button>
      </footer>
    </section>
  );
}
