import {
  TAX_DOCUMENT_HINTS,
  TAX_DOCUMENT_LABELS,
  type TaxDocumentType,
} from "../../../lib/tax";

const OPTIONS: TaxDocumentType[] = ["NONE", "BOLETA", "FACTURA"];

interface TaxDocumentSelectorProps {
  value: TaxDocumentType;
  onChange: (value: TaxDocumentType) => void;
  disabled?: boolean;
}

/** Selector de documento tributario: sin documento, boleta o factura. */
export function TaxDocumentSelector({ value, onChange, disabled = false }: TaxDocumentSelectorProps) {
  return (
    <div role="radiogroup" aria-label="Documento tributario" className="grid grid-cols-3 gap-2">
      {OPTIONS.map((option) => {
        const selected = option === value;

        return (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            onClick={() => onChange(option)}
            className={`rounded-lg border px-3 py-2.5 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${
              selected
                ? "border-indigo-500 bg-indigo-50 ring-1 ring-indigo-500"
                : "border-slate-300 bg-white hover:bg-slate-50"
            }`}
          >
            <span className={`block text-sm font-semibold ${selected ? "text-indigo-800" : "text-slate-800"}`}>
              {TAX_DOCUMENT_LABELS[option]}
            </span>
            <span className={`mt-0.5 block text-xs leading-snug ${selected ? "text-indigo-700" : "text-slate-500"}`}>
              {TAX_DOCUMENT_HINTS[option]}
            </span>
          </button>
        );
      })}
    </div>
  );
}
