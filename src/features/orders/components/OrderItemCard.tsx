import { useState } from "react";
import { ChevronDown, Trash2 } from "lucide-react";

import type { Garment, Logo } from "../../../types";
import type { OrderBuilderItem } from "../types/create-order";

import { QuantityStepper } from "../../../components/ui/QuantityStepper";
import { OrderLogoSelector } from "./OrderLogoSelector";
import { OrderItemLogoRow } from "./OrderItemLogoRow";
import type { OrderPricingContext } from "../../../hooks/usePricing";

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
  /** Datos para el precio sugerido de cada bordado. */
  pricing?: OrderPricingContext;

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

  /** Número de la prenda dentro del pedido. */
  index?: number;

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
  pricing,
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
  index,
  disabled = false,
}: OrderItemCardProps) {
  const [showInstructions, setShowInstructions] = useState(
    Boolean(description.trim() || notes.trim()),
  );

  const subtotal = logos.reduce(
    (total, logo) => total + (Number(logo.unitPrice) || 0) * logo.quantity,
    0,
  );

  const effectiveMinQuantity = Math.max(
    1,
    minQuantity,
    ...logos.map((logo) => logo.minQuantity ?? 1),
  );

  const selectedLogoIds = logos.map((logo) => logo.logoId);
  const inputClass =
    "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-base font-normal text-slate-900 sm:text-sm";

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
      {/* Prenda y cantidad */}
      <div className="border-b border-slate-100 p-3 sm:p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {index !== undefined && (
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Prenda {index}</p>
            )}
            <h3 className="truncate text-base font-semibold text-slate-900">{garment.name}</h3>
            {garment.description && <p className="text-sm text-slate-500">{garment.description}</p>}
            {notice && <p className="mt-1 text-xs font-medium text-indigo-700">{notice}</p>}
          </div>

          <button
            type="button"
            disabled={disabled || !removable}
            title={removable ? "Quitar prenda" : "No se puede quitar: ya tiene producción asignada"}
            aria-label={`Quitar ${garment.name}`}
            onClick={onRemove}
            className="-mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-30"
          >
            <Trash2 size={17} aria-hidden="true" />
          </button>
        </div>

        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="text-sm font-medium text-slate-700">Cantidad de prendas</span>
          <QuantityStepper
            value={quantity}
            onChange={onQuantityChange}
            min={effectiveMinQuantity}
            disabled={disabled}
            label={`Cantidad de ${garment.name}`}
          />
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3">
          <label className="text-xs font-medium text-slate-600">
            Talla
            <input
              value={size}
              onChange={(event) => onDetailsChange({ size: event.target.value })}
              disabled={disabled}
              className={inputClass}
              placeholder="M, 10, única"
            />
          </label>
          <label className="text-xs font-medium text-slate-600">
            Color
            <input
              value={color}
              onChange={(event) => onDetailsChange({ color: event.target.value })}
              disabled={disabled}
              className={inputClass}
              placeholder="Azul marino"
            />
          </label>
        </div>

        {showInstructions ? (
          <div className="mt-3 space-y-3">
            <label className="block text-xs font-medium text-slate-600">
              Descripción e instrucciones
              <textarea
                value={description}
                onChange={(event) => onDetailsChange({ description: event.target.value })}
                disabled={disabled}
                rows={2}
                className={inputClass}
                placeholder="Material, personalización o instrucciones para producción"
              />
            </label>
            <label className="block text-xs font-medium text-slate-600">
              Notas de preparación
              <textarea
                value={notes}
                onChange={(event) => onDetailsChange({ notes: event.target.value })}
                disabled={disabled}
                rows={2}
                className={inputClass}
                placeholder="Separación por tallas, entrega parcial, cuidado especial…"
              />
            </label>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowInstructions(true)}
            className="mt-3 flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-800"
          >
            <ChevronDown size={16} aria-hidden="true" />
            Agregar instrucciones o notas
          </button>
        )}
      </div>

      {/* Bordados */}
      <div className="p-3 sm:p-4">
        <div className="mb-2 flex items-center justify-between gap-3">
          <h4 className="text-sm font-semibold text-slate-800">Bordados</h4>
          <span className="shrink-0 whitespace-nowrap text-xs text-slate-500">
            {logos.length} {logos.length === 1 ? "bordado" : "bordados"}
          </span>
        </div>

        <div className="space-y-2">
          {logos.length === 0 && (
            <p className="rounded-lg border border-dashed border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
              Agrega al menos un bordado a esta prenda.
            </p>
          )}

          {logos.map((logo) => (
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
              onQuantityChange={(nextQuantity) => onLogoQuantityChange(logo.id, nextQuantity)}
              onPlacementChange={(placement) => onLogoPlacementChange(logo.id, placement)}
              onPriceChange={onLogoPriceChange ? (price) => onLogoPriceChange(logo.id, price) : undefined}
              onRemove={() => onRemoveLogo(logo.id)}
              disabled={disabled}
              pricing={
                pricing
                  ? {
                      settings: pricing.settings,
                      stitches: pricing.specs.get(logo.logoId)?.stitches ?? null,
                      colors: pricing.specs.get(logo.logoId)?.colors ?? null,
                      orderQuantity: pricing.totals.get(logo.logoId) ?? logo.quantity,
                    }
                  : undefined
              }
            />
          ))}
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

        <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3">
          <span className="text-sm font-medium text-slate-600">Subtotal de la prenda</span>
          <span className="text-base font-bold text-slate-900">{formatCurrency(subtotal)}</span>
        </div>
      </div>
    </div>
  );
}
