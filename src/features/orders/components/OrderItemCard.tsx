import type { Garment, Logo } from "../../../types";
import type { OrderBuilderItem } from "../types/create-order";

import { OrderLogoSelector } from "./OrderLogoSelector";
import { OrderItemLogoRow } from "./OrderItemLogoRow";

export interface OrderBuilderLogo {
  id: string;

  logoId: string;

  name: string;

  unitPrice: string;

  quantity: number;
  placement: string;

  catalogPrice?: string;
  minQuantity?: number;
  lockedHint?: string;
  removable?: boolean;
}

interface OrderItemCardProps {
  garment: Garment;

  quantity: number;
  description: string;
  notes: string;
  size: string;
  color: string;
  onDetailsChange: (changes: Partial<OrderBuilderItem>) => void;
  onLogoPlacementChange: (logoId: string, placement: string) => void;

  logos: OrderBuilderLogo[];

  customerId?: string;

  onQuantityChange: (quantity: number) => void;

  onAddLogo: (logo: Logo) => void;

  onCreateNewLogo: (name: string) => void;

  onLogoQuantityChange: (logoId: string, quantity: number) => void;

  onRemoveLogo: (logoId: string) => void;

  onRemove: () => void;

  /** Habilita la edición del precio unitario de cada bordado. */
  onLogoPriceChange?: (logoId: string, price: string) => void;

  /** Si es false no se puede eliminar la prenda. */
  removable?: boolean;

  /** Cantidad mínima de prendas (p. ej. por producción asignada). */
  minQuantity?: number;

  /** Aviso mostrado bajo el nombre de la prenda. */
  notice?: string;

  disabled?: boolean;
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(value);
}

export function OrderItemCard({
  garment,
  quantity,
  description,
  notes,
  size,
  color,
  onDetailsChange,
  onLogoPlacementChange,
  logos,
  customerId,
  onQuantityChange,
  onAddLogo,
  onCreateNewLogo,
  onLogoQuantityChange,
  onRemoveLogo,
  onRemove,
  onLogoPriceChange,
  removable = true,
  minQuantity = 1,
  notice,
  disabled = false,
}: OrderItemCardProps) {
  const logosSubtotal = logos.reduce(
    (total, logo) => total + (Number(logo.unitPrice) || 0) * logo.quantity,
    0,
  );

  const effectiveMinQuantity = Math.max(
    1,
    minQuantity,
    ...logos.map((logo) => logo.minQuantity ?? 1),
  );

  const subtotal = logosSubtotal;

  function decreaseQuantity() {
    if (quantity <= effectiveMinQuantity) return;

    const nextQuantity = quantity - 1;

    onQuantityChange(nextQuantity);

    logos.forEach((logo) => {
      if (logo.quantity > nextQuantity) {
        onLogoQuantityChange(logo.id, nextQuantity);
      }
    });
  }

  function increaseQuantity() {
    onQuantityChange(quantity + 1);
  }

  const selectedLogoIds = logos.map((logo) => logo.logoId);

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 p-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              {garment.name}
            </h3>

            {garment.description && (
              <p className="mt-1 text-sm text-slate-500">
                {garment.description}
              </p>
            )}

            {notice && (
              <p className="mt-1 text-xs font-medium text-indigo-700">{notice}</p>
            )}
          </div>

          <button
            type="button"
            disabled={disabled || !removable}
            title={removable ? undefined : "No se puede eliminar: ya tiene producción asignada"}
            onClick={onRemove}
            className="rounded-md px-2 py-1 text-sm text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Eliminar
          </button>
        </div>

        <div className="mt-4 flex items-center justify-between">
          <span className="text-sm font-medium text-slate-700">Cantidad</span>

          <div className="flex items-center rounded-lg border border-slate-200">
            <button
              type="button"
              disabled={disabled || quantity <= effectiveMinQuantity}
              onClick={decreaseQuantity}
              className="px-3 py-1.5 text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              −
            </button>

            <input
              type="text"
              value={quantity}
              onChange={(e) => onQuantityChange(Number(e.target.value))}
              inputMode="numeric"
              aria-label={`Cantidad de ${garment.name}`}
              className="w-16 text-center text-sm font-semibold text-slate-900"
            />

            <button
              type="button"
              disabled={disabled}
              onClick={increaseQuantity}
              className="px-3 py-1.5 text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              +
            </button>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          {([ ["size", "Talla"], ["color", "Color"] ] as const).map(([key, label]) => (
            <label key={key} className="text-xs font-medium text-slate-600">
              {label}
              <input value={key === "size" ? size : color} onChange={(event) => onDetailsChange({ [key]: event.target.value })} disabled={disabled} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal text-slate-900" placeholder={key === "size" ? "Ej. M, 10, único" : "Ej. azul marino"} />
            </label>
          ))}
          <label className="col-span-2 text-xs font-medium text-slate-600">
            Descripción e instrucciones de la prenda
            <textarea value={description} onChange={(event) => onDetailsChange({ description: event.target.value })} disabled={disabled} rows={2} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal text-slate-900" placeholder="Material, personalización o instrucciones para producción" />
          </label>
          <label className="col-span-2 text-xs font-medium text-slate-600">
            Notas de preparación
            <textarea value={notes} onChange={(event) => onDetailsChange({ notes: event.target.value })} disabled={disabled} rows={2} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal text-slate-900" placeholder="Separación por tallas, entrega parcial, cuidado especial..." />
          </label>
        </div>
      </div>

      <div className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h4 className="text-sm font-semibold text-slate-800">Bordados</h4>

            <p className="mt-0.5 text-xs text-slate-500">
              Agrega los bordados que llevará esta prenda.
            </p>
          </div>

          <span className="shrink-0 whitespace-nowrap text-xs text-slate-500">
            {logos.length} {logos.length === 1 ? "bordado" : "bordados"}
          </span>
        </div>

        <div className="space-y-2">
          {logos.length === 0 ? (
            <div className="rounded-lg border border-dashed border-amber-300 bg-amber-50 p-3 text-sm text-amber-700">
              Esta prenda todavía no tiene ningún bordado.
            </div>
          ) : (
            logos.map((logo) => (
              <OrderItemLogoRow
                key={logo.id}
                logo={{
                  id: logo.id,
                  name: logo.name,
                  unitPrice: logo.unitPrice,
                  quantity: logo.quantity,
                  placement: logo.placement,
                }}
                maxQuantity={quantity}
                minQuantity={logo.minQuantity}
                catalogPrice={logo.catalogPrice}
                lockedHint={logo.lockedHint}
                removable={logo.removable ?? true}
                onQuantityChange={(nextQuantity) =>
                  onLogoQuantityChange(logo.id, nextQuantity)
                }
                onPlacementChange={(placement) => onLogoPlacementChange(logo.id, placement)}
                onPriceChange={
                  onLogoPriceChange
                    ? (price) => onLogoPriceChange(logo.id, price)
                    : undefined
                }
                onRemove={() => onRemoveLogo(logo.id)}
                disabled={disabled}
              />
            ))
          )}
        </div>

        <div className="mt-3">
          <OrderLogoSelector
            customerId={customerId}
            itemQuantity={quantity}
            selectedLogoIds={selectedLogoIds}
            onSelect={onAddLogo}
            onCreateNew={onCreateNewLogo}
            disabled={disabled}
          />
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-4">
          <span className="text-sm font-medium text-slate-600">
            Subtotal de la prenda
          </span>

          <span className="text-base font-bold text-slate-900">
            {formatCurrency(subtotal)}
          </span>
        </div>
      </div>
    </div>
  );
}
