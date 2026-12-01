import { useState, type ReactNode } from "react";
import { Plus, Trash2 } from "lucide-react";

import { usePricingSettings, useUpdatePricingSettings } from "../../hooks/usePricing";
import type { PricingSettings } from "../../types";
import { useToast } from "../../components/ui";
import { getApiErrorMessage } from "../../lib/getApiErrorMessage";
import {
  costPerMachineMinute,
  estimateEmbroidery,
  evaluatePrice,
  materialCosts,
  monthlyFixedCosts,
} from "../../lib/pricing";

const clp = (value: number) =>
  new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(value);

type NumberKey = {
  [K in keyof PricingSettings]: PricingSettings[K] extends number ? K : never;
}[keyof PricingSettings];

interface PricingSettingsSectionProps {
  canEdit: boolean;
}

/**
 * Costos del taller, máquina, materiales y tarifas. Con esto la app calcula
 * el costo real de cada bordado y un precio sugerido al cotizar.
 */
export function PricingSettingsSection({ canEdit }: PricingSettingsSectionProps) {
  const toast = useToast();
  const { data, isLoading, isError, error } = usePricingSettings();
  const update = useUpdatePricingSettings();
  const [draft, setDraft] = useState<PricingSettings | null>(null);

  // Se toma la configuración guardada como borrador inicial.
  if (data && !draft) setDraft(data);

  if (isLoading) return <Panel title="Costos y tarifas"><p className="text-sm text-slate-500">Cargando…</p></Panel>;
  if (isError || !draft) {
    return (
      <Panel title="Costos y tarifas">
        <p className="text-sm text-red-700">{isError ? getApiErrorMessage(error) : "Sin datos"}</p>
      </Panel>
    );
  }

  const settings = draft;
  const set = <K extends keyof PricingSettings>(key: K, value: PricingSettings[K]) =>
    setDraft((current) => (current ? { ...current, [key]: value } : current));
  const num = (
    key: NumberKey,
    label: string,
    options: { suffix?: string; prefix?: string; step?: number; hint?: string } = {},
  ) => (
    <NumberField
      key={key}
      label={label}
      value={settings[key]}
      onChange={(value) => set(key, value)}
      disabled={!canEdit}
      {...options}
    />
  );

  const fixed = monthlyFixedCosts(settings);
  const perMinute = costPerMachineMinute(settings);
  const materials = materialCosts(settings);
  const dirty = JSON.stringify(settings) !== JSON.stringify(data);

  async function save() {
    try {
      const saved = await update.mutateAsync(settings);
      setDraft(saved);
      toast.success("Costos y tarifas guardados", "Los precios sugeridos ya usan estos valores.");
    } catch (saveError) {
      toast.error("No se pudo guardar", getApiErrorMessage(saveError));
    }
  }

  return (
    <Panel
      title="Costos y tarifas"
      description="Con estos datos la app calcula cuánto te cuesta cada bordado y sugiere un precio al cotizar."
    >
      {/* Resumen */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Costos fijos al mes" value={clp(fixed)} />
        <Stat label="Costo por hora de máquina" value={clp(perMinute * 60)} />
        <Stat label="Hilo por 1.000 puntadas" value={clp(materials.threadPer1000)} />
        <Stat label="Entretela por prenda" value={clp(materials.stabilizerPerPiece)} />
      </div>

      <Group title="Costos fijos mensuales">
        <div className="space-y-2">
          {settings.monthlyCosts.map((cost, index) => (
            <div key={index} className="flex items-center gap-2">
              <input
                value={cost.name}
                disabled={!canEdit}
                maxLength={60}
                onChange={(event) =>
                  set(
                    "monthlyCosts",
                    settings.monthlyCosts.map((item, i) => (i === index ? { ...item, name: event.target.value } : item)),
                  )
                }
                aria-label="Concepto"
                className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-base sm:text-sm"
              />
              <div className="w-36 shrink-0">
                <NumberField
                  label=""
                  value={cost.amount}
                  disabled={!canEdit}
                  onChange={(value) =>
                    set(
                      "monthlyCosts",
                      settings.monthlyCosts.map((item, i) => (i === index ? { ...item, amount: value } : item)),
                    )
                  }
                  prefix="$"
                />
              </div>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => set("monthlyCosts", settings.monthlyCosts.filter((_, i) => i !== index))}
                  aria-label={`Quitar ${cost.name}`}
                  className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-red-600"
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
          {canEdit && (
            <button
              type="button"
              onClick={() => set("monthlyCosts", [...settings.monthlyCosts, { name: "Otro", amount: 0 }])}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600"
            >
              <Plus size={16} aria-hidden="true" /> Agregar costo
            </button>
          )}
          <p className="text-xs text-slate-500">
            Incluye lo que pagas cada mes para que el taller funcione. Tu sueldo no va aquí: es lo que queda como ganancia.
          </p>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {num("productiveHoursPerMonth", "Horas bordando al mes", {
            suffix: "h",
            hint: "De 10 a 19, lunes a viernes, son ~198 h de taller. Descuenta el tiempo en que la máquina está detenida.",
          })}
        </div>
      </Group>

      <Group title="Máquina">
        <div className="grid gap-3 sm:grid-cols-3">
          {num("rpm", "Velocidad", { suffix: "RPM" })}
          {num("efficiencyPercent", "Velocidad real", { suffix: "%", hint: "Cortes, cambios de color y paradas." })}
          {num("heads", "Cabezales en uso")}
          {num("colorChangeMinutes", "Cambio de color", { suffix: "min", step: 0.05 })}
          {num("loadMinutesPerCycle", "Cargar y descargar prendas", { suffix: "min/pasada", step: 0.5 })}
        </div>
      </Group>

      <Group title="Materiales">
        <label className="mb-3 flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={settings.materialsIncludeVat}
            disabled={!canEdit}
            onChange={(event) => set("materialsIncludeVat", event.target.checked)}
            className="h-4 w-4 rounded border-slate-300"
          />
          Los precios de materiales ya incluyen IVA
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          {num("threadConePrice", "Cono de hilo: precio", { prefix: "$" })}
          {num("threadConeMeters", "Cono de hilo: metros", { suffix: "m" })}
          {num("bobbinConePrice", "Hilo de bobina: precio", { prefix: "$" })}
          {num("bobbinConeMeters", "Hilo de bobina: metros", { suffix: "m", hint: "30.000 yardas = 27.432 m" })}
          {num("threadMetersPer1000", "Hilo superior por 1.000 puntadas", { suffix: "m", step: 0.1 })}
          {num("bobbinMetersPer1000", "Hilo de bobina por 1.000 puntadas", { suffix: "m", step: 0.1 })}
          {num("stabilizerRollPrice", "Rollo de entretela: precio", { prefix: "$" })}
          {num("stabilizerPieceCm", "Corte de entretela por prenda", { suffix: "cm de lado" })}
          {num("stabilizerRollWidthCm", "Rollo de entretela: ancho", { suffix: "cm" })}
          {num("stabilizerRollLengthM", "Rollo de entretela: largo", { suffix: "m" })}
        </div>
      </Group>

      <Group title="Tarifas">
        <div className="grid gap-3 sm:grid-cols-3">
          {num("basePrice", "Cargo base por prenda", { prefix: "$" })}
          {num("pricePer1000", "Por cada 1.000 puntadas", { prefix: "$" })}
          {num("minimumPrice", "Precio mínimo por bordado", { prefix: "$" })}
          {num("includedColors", "Colores incluidos")}
          {num("pricePerExtraColor", "Por color adicional", { prefix: "$" })}
          {num("setupFee", "Puesta en marcha (pedidos chicos)", {
            prefix: "$",
            hint: "Se reparte entre las prendas cuando son menos que los cabezales.",
          })}
          {num("digitizingMinimum", "Matriz desde", { prefix: "$" })}
          {num("targetHourlyRevenue", "Meta de ingreso por hora", { prefix: "$" })}
          {num("roundTo", "Redondear precios a", { prefix: "$" })}
        </div>
      </Group>

      <Group title="Así quedan tus precios sugeridos">
        <PreviewTable settings={settings} />
      </Group>

      {canEdit ? (
        <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] flex gap-2 border-t border-slate-100 bg-white/95 pt-3 backdrop-blur lg:bottom-0">
          <button
            type="button"
            onClick={() => setDraft(data ?? null)}
            disabled={!dirty || update.isPending}
            className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 disabled:opacity-40"
          >
            Descartar
          </button>
          <button
            type="button"
            onClick={save}
            disabled={!dirty || update.isPending}
            className="flex-1 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40 sm:flex-none"
          >
            {update.isPending ? "Guardando…" : "Guardar costos y tarifas"}
          </button>
        </div>
      ) : (
        <p className="text-sm text-slate-500">Solo un propietario o administrador puede cambiar estos valores.</p>
      )}
    </Panel>
  );
}

function PreviewTable({ settings }: { settings: PricingSettings }) {
  const sizes = [2_000, 5_000, 10_000];
  const quantities = [1, 3, settings.heads, 50];

  return (
    <div className="-mx-1 overflow-x-auto px-1">
      <table className="w-full min-w-[420px] text-sm">
        <thead>
          <tr className="text-left text-xs text-slate-500">
            <th className="py-1.5 pr-2 font-medium">Puntadas</th>
            {quantities.map((quantity) => (
              <th key={quantity} className="py-1.5 pr-2 text-right font-medium">
                {quantity} {quantity === 1 ? "prenda" : "prendas"}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {sizes.map((stitches) => (
            <tr key={stitches}>
              <td className="py-2 pr-2 font-medium text-slate-800">{stitches.toLocaleString("es-CL")}</td>
              {quantities.map((quantity) => {
                const estimate = estimateEmbroidery({ stitches, quantity }, settings);
                const evaluation = evaluatePrice(estimate.suggestedPrice, quantity, estimate, settings);
                return (
                  <td key={quantity} className="py-2 pr-2 text-right">
                    <span className="font-semibold text-slate-900">{clp(estimate.suggestedPrice)}</span>
                    <span className="block text-xs text-slate-500">
                      costo {clp(estimate.costPerUnit)} · {Math.round(evaluation.marginPercent)} %
                    </span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-slate-500">Precio por prenda con {settings.includedColors} colores. El costo incluye máquina y materiales.</p>
    </div>
  );
}

function NumberField({
  label,
  value,
  onChange,
  disabled,
  suffix,
  prefix,
  step,
  hint,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
  suffix?: string;
  prefix?: string;
  step?: number;
  hint?: string;
}) {
  const [text, setText] = useState(String(value));
  const [lastValue, setLastValue] = useState(value);

  // Si el valor cambia desde afuera (descartar o guardar), se actualiza el texto.
  if (value !== lastValue) {
    setLastValue(value);
    if (Number(text) !== value) setText(String(value));
  }

  return (
    <label className="block text-sm">
      {label && <span className="mb-1 block font-medium text-slate-700">{label}</span>}
      <span className="relative block">
        {prefix && (
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">{prefix}</span>
        )}
        <input
          type="number"
          inputMode="decimal"
          min={0}
          step={step ?? 1}
          value={text}
          disabled={disabled}
          onChange={(event) => {
            setText(event.target.value);
            const parsed = Number(event.target.value);
            if (event.target.value !== "" && Number.isFinite(parsed) && parsed >= 0) {
              setLastValue(parsed);
              onChange(parsed);
            }
          }}
          className={`w-full rounded-lg border border-slate-300 py-2 text-base disabled:bg-slate-50 sm:text-sm ${
            prefix ? "pl-7" : "pl-3"
          } ${suffix ? "pr-20" : "pr-3"}`}
        />
        {suffix && (
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
            {suffix}
          </span>
        )}
      </span>
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

function Panel({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-5">
      <div>
        <h2 className="font-semibold text-slate-900">{title}</h2>
        {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      </div>
      {children}
    </section>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="border-t border-slate-100 pt-4">
      <h3 className="mb-3 text-sm font-semibold text-slate-800">{title}</h3>
      {children}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-slate-50 px-3 py-2">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="font-semibold text-slate-900">{value}</p>
    </div>
  );
}
