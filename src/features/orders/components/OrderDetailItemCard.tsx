import type { OrderItem } from "../../../types";

interface OrderDetailItemCardProps {
  item: OrderItem;
}

function formatCurrency(value: string | number) {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(Number(value));
}

const ITEM_STATUS: Record<string, { label: string; className: string }> = {
  PENDING: { label: "Pendiente", className: "bg-slate-100 text-slate-600" },
  IN_PROGRESS: { label: "En producción", className: "bg-indigo-50 text-indigo-700" },
  READY: { label: "Listo", className: "bg-emerald-50 text-emerald-700" },
  DELIVERED: { label: "Entregado", className: "bg-emerald-100 text-emerald-800" },
  CANCELLED: { label: "Cancelado", className: "bg-red-50 text-red-700" },
};

/** Prenda del pedido en modo lectura: compacta y fácil de escanear. */
export function OrderDetailItemCard({ item }: OrderDetailItemCardProps) {
  const status = ITEM_STATUS[item.status] ?? { label: item.status, className: "bg-slate-100 text-slate-600" };
  const variant = [item.size && `Talla ${item.size}`, item.color].filter(Boolean).join(" · ");

  return (
    <article className="rounded-xl border border-slate-200 p-3 sm:p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold text-slate-900">
              {item.quantity} × {item.garment.name}
            </h3>
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${status.className}`}>
              {status.label}
            </span>
          </div>
          {variant && <p className="mt-0.5 text-sm text-slate-600">{variant}</p>}
        </div>
        <p className="shrink-0 text-base font-bold text-slate-900">{formatCurrency(item.subtotal)}</p>
      </div>

      {(item.description || item.notes) && (
        <div className="mt-2 space-y-1 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
          {item.description && <p className="whitespace-pre-wrap">{item.description}</p>}
          {item.notes && <p className="whitespace-pre-wrap text-xs">Preparación: {item.notes}</p>}
        </div>
      )}

      {item.logos.length === 0 ? (
        <p className="mt-2 rounded-lg border border-dashed border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-700">
          Esta prenda no tiene bordados asociados.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-slate-100 border-t border-slate-100">
          {item.logos.map((itemLogo) => (
            <li key={itemLogo.id} className="flex items-start justify-between gap-3 pt-2 [&:not(:first-child)]:mt-2">
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-800">
                  Bordado {itemLogo.logoName}
                  {itemLogo.placement && (
                    <span className="font-normal text-indigo-700"> · {itemLogo.placement}</span>
                  )}
                </p>
                <p className="text-xs text-slate-500">
                  {itemLogo.quantity} × {formatCurrency(itemLogo.unitPrice)}
                  {itemLogo.quantity < item.quantity && ` (de ${item.quantity} prendas)`}
                </p>
                {itemLogo.notes && <p className="text-xs text-slate-400">{itemLogo.notes}</p>}
              </div>
              {item.logos.length > 1 && (
                <p className="shrink-0 text-sm font-semibold text-slate-700">
                  {formatCurrency(Number(itemLogo.unitPrice) * itemLogo.quantity)}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
