import type { OrderDetail } from "../../../types";

import { OrderDetailItemCard } from "./OrderDetailItemCard";

interface OrderDetailItemsProps {
  order: OrderDetail;
  /** Si se entrega, muestra el botón para editar prendas y precios. */
  onEdit?: () => void;
}

export function OrderDetailItems({ order, onEdit }: OrderDetailItemsProps) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-slate-900">Prendas</h2>

            <p className="mt-1 text-sm text-slate-500">
              {order.items.length}{" "}
              {order.items.length === 1 ? "tipo de prenda" : "tipos de prenda"}
              <span className="sm:hidden">
                {" "}· {order.items.reduce((total, item) => total + item.quantity, 0)} u.
              </span>
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden whitespace-nowrap rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 sm:inline">
              {order.items.reduce((total, item) => total + item.quantity, 0)}{" "}
              unidades
            </span>

            {onEdit && (
              <button
                type="button"
                onClick={onEdit}
                className="whitespace-nowrap rounded-lg border border-indigo-200 px-3 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-50"
              >
                Editar prendas
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="space-y-3 p-5 sm:p-6">
        {order.items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50 px-4 py-8 text-center text-sm text-amber-900">
            <p className="font-semibold">Pedido sin detalle</p>
            <p className="mt-1">
              Cuando termines de bordar y empacar, registra las prendas, bordados y cantidades.
            </p>
            {onEdit && (
              <button
                type="button"
                onClick={onEdit}
                className="mt-3 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700"
              >
                Registrar detalle
              </button>
            )}
          </div>
        ) : (
          order.items.map((item) => (
            <OrderDetailItemCard key={item.id} item={item} />
          ))
        )}
      </div>
    </section>
  );
}
