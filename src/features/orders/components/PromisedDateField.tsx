import { CalendarDays, X } from "lucide-react";

import {
  DELIVERY_PRESETS,
  deliveryDateIn,
  formatDeliveryDate,
  rememberDeliveryDays,
  todayLocal,
} from "../../../lib/deliveryDates";

interface PromisedDateFieldProps {
  /** YYYY-MM-DD o cadena vacía. */
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  label?: string;
}

/**
 * Fecha de entrega con botones rápidos (hoy, mañana, 3 días, 1 semana,
 * 2 semanas) y un calendario para cualquier otra fecha.
 */
export function PromisedDateField({
  value,
  onChange,
  disabled,
  label = "Fecha de entrega",
}: PromisedDateFieldProps) {
  const today = todayLocal();
  const isPast = Boolean(value) && value < today;

  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <span className="text-sm font-medium text-slate-700">{label}</span>
        {value ? (
          <span className={`text-sm font-semibold ${isPast ? "text-red-700" : "text-slate-900"}`}>
            {formatDeliveryDate(value)}
          </span>
        ) : (
          <span className="text-sm text-amber-700">Sin fecha</span>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {DELIVERY_PRESETS.map((preset) => {
          const date = deliveryDateIn(preset.days);
          const active = value === date;
          return (
            <button
              key={preset.days}
              type="button"
              disabled={disabled}
              aria-pressed={active}
              onClick={() => {
                onChange(date);
                rememberDeliveryDays(preset.days);
              }}
              className={`rounded-full border px-3.5 py-2 text-sm font-medium transition disabled:opacity-50 ${
                active
                  ? "border-indigo-600 bg-indigo-600 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
              }`}
            >
              {preset.label}
            </button>
          );
        })}

        <label
          className={`relative inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-medium transition ${
            value && !DELIVERY_PRESETS.some((preset) => deliveryDateIn(preset.days) === value)
              ? "border-indigo-600 bg-indigo-50 text-indigo-700"
              : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
          }`}
        >
          <CalendarDays size={15} aria-hidden="true" />
          Otra
          <input
            type="date"
            value={value}
            min={today}
            disabled={disabled}
            onChange={(event) => onChange(event.target.value)}
            aria-label="Elegir otra fecha de entrega"
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>

        {value && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange("")}
            aria-label="Quitar fecha de entrega"
            className="inline-flex items-center rounded-full px-2 text-slate-400 hover:text-slate-700 disabled:opacity-50"
          >
            <X size={16} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
