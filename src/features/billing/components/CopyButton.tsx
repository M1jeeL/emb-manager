import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Respaldo para navegadores sin permiso de portapapeles.
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  }
}

interface CopyButtonProps {
  value: string;
  label: string;
  className?: string;
}

/** Botón de copiar con confirmación visual breve. */
export function CopyButton({ value, label, className = "" }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(timer);
  }, [copied]);

  return (
    <button
      type="button"
      onClick={async () => setCopied(await copyText(value))}
      disabled={!value}
      aria-label={copied ? `${label} copiado` : `Copiar ${label}`}
      title={copied ? "Copiado" : `Copiar ${label}`}
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition disabled:opacity-30 ${
        copied
          ? "border-emerald-300 bg-emerald-50 text-emerald-700"
          : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-800"
      } ${className}`}
    >
      {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
    </button>
  );
}

interface CopyFieldProps {
  label: string;
  value: string | null | undefined;
  /** Texto a copiar si difiere del mostrado (p. ej. montos sin formato). */
  copyValue?: string;
  missing?: string;
  strong?: boolean;
}

/** Fila "etiqueta / valor / copiar" para traspasar datos al SII. */
export function CopyField({ label, value, copyValue, missing, strong }: CopyFieldProps) {
  return (
    <div className="flex items-center gap-3 py-2">
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</p>
        {value ? (
          <p className={`break-words text-sm ${strong ? "font-bold text-slate-950" : "font-medium text-slate-800"}`}>
            {value}
          </p>
        ) : (
          <p className="text-sm text-red-600">{missing ?? "Sin registrar"}</p>
        )}
      </div>
      <CopyButton value={copyValue ?? value ?? ""} label={label.toLowerCase()} />
    </div>
  );
}
