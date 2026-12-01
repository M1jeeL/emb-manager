import { Lightbulb, Trash2 } from "lucide-react";

import type { PricingSettings } from "../../../types";
import { estimateEmbroidery, evaluatePrice, formatMinutes } from "../../../lib/pricing";

import { QuantityStepper } from "../../../components/ui/QuantityStepper";

interface OrderItemLogoRowProps {
  logo: {
    id: string;
    name: string;
    unitPrice: string;
    quantity: number;
    placement: string;
  };

  maxQuantity: number;

  /** Cantidad mínima permitida (p. ej. unidades ya asignadas a producción). */
  minQuantity?: number;

  /** Precio de catálogo, para mostrar si el precio acordado es distinto. */
  catalogPrice?: string;

  /** Aviso corto cuando el bordado tiene restricciones (p. ej. en producción). */
  lockedHint?: string;

  /** Si es false no se puede quitar el bordado. */
  removable?: boolean;

  onQuantityChange: (quantity: number) => void;
  onPlacementChange: (placement: string) => void;

  /** Si se entrega, el precio unitario se puede editar. */
  onPriceChange?: (price: string) => void;

  onRemove: () => void;

  disabled?: boolean;

  /** Datos para mostrar el precio sugerido y la rentabilidad. */
  pricing?: {
    settings: PricingSettings;
    stitches: number | null;
    colors: number | null;
    /** Prendas con este logo en todo el pedido. */
    orderQuantity: number;
  };
}

function formatCurrency(value: string | number) {
  const amount = typeof value === "number" ? value : Number(value);

  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function OrderItemLogoRow({
  logo,
  maxQuantity,
  minQuantity = 1,
  catalogPrice,
  lockedHint,
  removable = true,
  onQuantityChange,
  onPlacementChange,
  onPriceChange,
  onRemove,
  disabled = false,
  pricing,
}: OrderItemLogoRowProps) {
  const subtotal = (Number(logo.unitPrice) || 0) * logo.quantity;
  const priceDiffers =
    catalogPrice !== undefined &&
    logo.unitPrice !== "" &&
    Number(catalogPrice) !== Number(logo.unitPrice);
  const appliesToAll = logo.quantity === maxQuantity;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3">
      {/* Nombre y quitar */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold text-slate-900">{logo.name}</p>
          {lockedHint && <p className="text-xs font-medium text-indigo-700">{lockedHint}</p>}
        </div>
        <button
          type="button"
          disabled={disabled || !removable}
          onClick={onRemove}
          title={removable ? `Quitar ${logo.name}` : "No se puede quitar: ya tiene producción asignada"}
          aria-label={`Quitar bordado ${logo.name}`}
          className="-mr-1 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-30"
        >
          <Trash2 size={17} aria-hidden="true" />
        </button>
      </div>

      {/* Cantidad y precio */}
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div>
          <p className="mb-1 text-xs font-medium text-slate-600">Prendas con este bordado</p>
          <QuantityStepper
            value={logo.quantity}
            onChange={onQuantityChange}
            min={Math.max(1, minQuantity)}
            max={maxQuantity}
            disabled={disabled}
            label={`prendas con ${logo.name}`}
            size="sm"
          />
          <p className={`mt-1 text-xs ${appliesToAll ? "text-slate-400" : "text-amber-700"}`}>
            {appliesToAll ? "Todas las prendas" : `De ${maxQuantity} prendas`}
          </p>
        </div>

        <div>
          <label htmlFor={`price-${logo.id}`} className="mb-1 block text-xs font-medium text-slate-600">
            Precio por bordado
          </label>
          {onPriceChange ? (
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">$</span>
              <input
                id={`price-${logo.id}`}
                type="text"
                inputMode="numeric"
                value={logo.unitPrice}
                onChange={(event) => onPriceChange(event.target.value.replace(/[^\d.]/g, ""))}
                onFocus={(event) => event.target.select()}
                disabled={disabled}
                className="w-full rounded-lg border border-slate-300 py-2 pl-7 pr-2 text-base font-semibold text-slate-900"
              />
            </div>
          ) : (
            <p className="py-2 text-base font-semibold text-slate-900">{formatCurrency(logo.unitPrice)}</p>
          )}
          {priceDiffers && (
            <p className="mt-1 text-xs text-amber-700">Catálogo: {formatCurrency(catalogPrice!)}</p>
          )}
        </div>
      </div>

      {pricing && <PriceSuggestion pricing={pricing} price={Number(logo.unitPrice) || 0} onUse={onPriceChange} disabled={disabled} />}

      {/* Ubicación */}
      <label className="mt-3 block text-xs font-medium text-slate-600">
        Ubicación del bordado
        <input
          value={logo.placement}
          onChange={(event) => onPlacementChange(event.target.value)}
          disabled={disabled}
          maxLength={100}
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-base font-normal text-slate-800 sm:text-sm"
          placeholder="Pecho izquierdo, manga, espalda…"
        />
      </label>

      {/* Subtotal */}
      <p className="mt-3 flex items-baseline justify-between border-t border-slate-100 pt-2 text-sm text-slate-500">
        <span>
          {logo.quantity} × {formatCurrency(logo.unitPrice)}
        </span>
        <span className="font-bold text-slate-900">{formatCurrency(subtotal)}</span>
      </p>
    </div>
  );
}

function PriceSuggestion({
  pricing,
  price,
  onUse,
  disabled,
}: {
  pricing: NonNullable<OrderItemLogoRowProps["pricing"]>;
  price: number;
  onUse?: (price: string) => void;
  disabled?: boolean;
}) {
  if (!pricing.stitches) {
    return (
      <p className="mt-2 text-xs text-slate-400">
        Registra las puntadas del logo para ver el precio sugerido.
      </p>
    );
  }

  const estimate = estimateEmbroidery(
    { stitches: pricing.stitches, colors: pricing.colors ?? undefined, quantity: pricing.orderQuantity },
    pricing.settings,
  );
  const evaluation = evaluatePrice(price, pricing.orderQuantity, estimate, pricing.settings);
  const tone = evaluation.belowCost
    ? "bg-red-50 text-red-800"
    : evaluation.belowTarget
      ? "bg-amber-50 text-amber-900"
      : "bg-emerald-50 text-emerald-900";

  return (
    <div className={`mt-2 rounded-lg px-3 py-2 text-xs ${tone}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5">
          <Lightbulb size={14} aria-hidden="true" />
          Sugerido <strong>{formatCurrency(estimate.suggestedPrice)}</strong>
          {estimate.setupPerUnit > 0 && <span className="opacity-75">(pocas prendas)</span>}
        </span>
        {onUse && price !== estimate.suggestedPrice && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => onUse(String(estimate.suggestedPrice))}
            className="rounded-md bg-white/70 px-2 py-1 font-semibold hover:bg-white"
          >
            Usar
          </button>
        )}
      </div>
      <p className="mt-0.5 opacity-80">
        {pricing.stitches.toLocaleString("es-CL")} puntadas · costo {formatCurrency(estimate.costPerUnit)} c/u · margen{" "}
        {Math.round(evaluation.marginPercent)} % · {formatMinutes(estimate.machineMinutes)} de máquina
        {evaluation.belowCost
          ? " · bajo el costo"
          : evaluation.belowTarget
            ? ` · ${formatCurrency(evaluation.hourlyRevenue)}/h, bajo tu meta`
            : ""}
      </p>
    </div>
  );
}
