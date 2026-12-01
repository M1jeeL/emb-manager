import { useState } from "react";
import { Minus, Plus } from "lucide-react";

interface QuantityStepperProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  disabled?: boolean;
  label: string;
  size?: "md" | "sm";
}

/**
 * Cantidad con botones − / + y campo editable.
 * Mientras se escribe se permite dejar el campo vacío; el valor se aplica
 * cuando es un entero válido y, al salir del campo, se corrige al rango.
 */
export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max,
  disabled = false,
  label,
  size = "md",
}: QuantityStepperProps) {
  const [draft, setDraft] = useState<string | null>(null);

  const clamp = (next: number) => Math.min(max ?? Number.MAX_SAFE_INTEGER, Math.max(min, next));
  const shown = draft ?? String(value);
  const button = size === "md" ? "h-10 w-10" : "h-9 w-9";

  function commit(text: string) {
    const parsed = Number.parseInt(text, 10);
    if (Number.isFinite(parsed)) {
      const next = clamp(parsed);
      if (next !== value) onChange(next);
    }
    setDraft(null);
  }

  return (
    <div className="inline-flex items-center rounded-lg border border-slate-300 bg-white">
      <button
        type="button"
        onClick={() => onChange(clamp(value - 1))}
        disabled={disabled || value <= min}
        aria-label={`Restar ${label}`}
        className={`${button} flex items-center justify-center rounded-l-lg text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-30`}
      >
        <Minus size={16} aria-hidden="true" />
      </button>
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        value={shown}
        disabled={disabled}
        aria-label={label}
        onFocus={(event) => event.target.select()}
        onChange={(event) => {
          const text = event.target.value.replace(/\D/g, "").slice(0, 6);
          setDraft(text);
          const parsed = Number.parseInt(text, 10);
          if (Number.isFinite(parsed) && parsed >= min && (max === undefined || parsed <= max)) {
            onChange(parsed);
          }
        }}
        onBlur={(event) => commit(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            (event.target as HTMLInputElement).blur();
          }
        }}
        className="w-14 border-x border-slate-200 py-2 text-center text-base font-semibold text-slate-900 outline-none focus:bg-indigo-50"
      />
      <button
        type="button"
        onClick={() => onChange(clamp(value + 1))}
        disabled={disabled || (max !== undefined && value >= max)}
        aria-label={`Sumar ${label}`}
        className={`${button} flex items-center justify-center rounded-r-lg text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-30`}
      >
        <Plus size={16} aria-hidden="true" />
      </button>
    </div>
  );
}
