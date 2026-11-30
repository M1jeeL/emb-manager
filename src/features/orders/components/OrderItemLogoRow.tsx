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
}

function formatCurrency(value: string | number) {
  const amount = typeof value === "number" ? value : Number(value);

  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(amount);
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
}: OrderItemLogoRowProps) {
  const subtotal = (Number(logo.unitPrice) || 0) * logo.quantity;
  const priceDiffers =
    catalogPrice !== undefined &&
    logo.unitPrice !== "" &&
    Number(catalogPrice) !== Number(logo.unitPrice);

  function decrease() {
    if (logo.quantity <= Math.max(1, minQuantity)) return;

    onQuantityChange(logo.quantity - 1);
  }

  function increase() {
    if (logo.quantity >= maxQuantity) return;

    onQuantityChange(logo.quantity + 1);
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-3 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-slate-900">
          {logo.name}
        </p>

        {onPriceChange ? (
          <label className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            Precio unitario
            <span className="relative">
              <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-slate-400">$</span>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="1"
                value={logo.unitPrice}
                onChange={(event) => onPriceChange(event.target.value)}
                disabled={disabled}
                aria-label={`Precio unitario de ${logo.name}`}
                className="w-28 rounded-md border border-slate-200 py-1 pl-5 pr-2 text-sm font-medium text-slate-800"
              />
            </span>
            {priceDiffers && (
              <span className="text-amber-700">
                Catálogo: {formatCurrency(catalogPrice!)}
              </span>
            )}
          </label>
        ) : (
          <p className="mt-0.5 text-xs text-slate-500">
            {formatCurrency(logo.unitPrice)} por unidad
          </p>
        )}
        {lockedHint && (
          <p className="mt-1 text-xs font-medium text-indigo-700">{lockedHint}</p>
        )}
        <label className="mt-2 block text-xs text-slate-500">Ubicación del bordado
          <input value={logo.placement} onChange={(event) => onPlacementChange(event.target.value)} disabled={disabled} maxLength={100} className="mt-1 w-full rounded-md border border-slate-200 px-2 py-1.5 text-sm text-slate-800" placeholder="Pecho izquierdo, manga, espalda..." />
        </label>
      </div>

      <div className="flex items-center rounded-md border border-slate-200">
        <button
          type="button"
          disabled={disabled || logo.quantity <= Math.max(1, minQuantity)}
          onClick={decrease}
          className="px-2.5 py-1.5 text-sm text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          −
        </button>

        <input
          type="text"
          value={logo.quantity}
          onChange={(e) => onQuantityChange(Number(e.target.value))}
          inputMode="numeric"
          aria-label={`Unidades con ${logo.name}`}
          className="w-14 text-center text-sm font-semibold text-slate-900"
        />

        <button
          type="button"
          disabled={disabled || logo.quantity >= maxQuantity}
          onClick={increase}
          className="px-2.5 py-1.5 text-sm text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          +
        </button>
      </div>

      <div className="w-24 text-right">
        <p className="text-sm font-semibold text-slate-900">
          {formatCurrency(subtotal)}
        </p>
      </div>

      <button
        type="button"
        disabled={disabled || !removable}
        onClick={onRemove}
        title={removable ? undefined : "No se puede quitar: ya tiene producción asignada"}
        className="rounded-md p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40"
        aria-label={`Eliminar ${logo.name}`}
      >
        ×
      </button>
    </div>
  );
}
