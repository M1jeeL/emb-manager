import { useState } from "react";
import { Link } from "react-router-dom";
import { Calculator, Search, Settings2, X } from "lucide-react";

import { usePricingSettings } from "../../hooks/usePricing";
import { useLogos } from "../../hooks/useLogos";
import type { Logo } from "../../types";
import { ErrorState, LoadingState, PageHeader } from "../../components/ui";
import { QuantityStepper } from "../../components/ui/QuantityStepper";
import { getApiErrorMessage } from "../../lib/getApiErrorMessage";
import { estimateEmbroidery, evaluatePrice, formatMinutes, logoSpecs } from "../../lib/pricing";
import { CopyButton } from "../billing/components/CopyButton";

const clp = (value: number) =>
  new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(value);

/**
 * Cotizador rápido: puntadas, colores y cantidad → precio sugerido,
 * costo, margen y un mensaje listo para enviar al cliente.
 */
export function QuoteCalculatorPage() {
  const { data: settings, isLoading, isError, error, refetch } = usePricingSettings();

  const [logo, setLogo] = useState<Logo | null>(null);
  const [stitchText, setStitchText] = useState("");
  const [colorText, setColorText] = useState("");
  const [quantity, setQuantity] = useState(10);
  const [withDigitizing, setWithDigitizing] = useState(false);
  const [digitizingText, setDigitizingText] = useState("");
  const [priceText, setPriceText] = useState("");

  if (isLoading) return <LoadingState message="Cargando tarifas..." />;
  if (isError || !settings) return <ErrorState description={getApiErrorMessage(error)} action={() => refetch()} />;

  const stitches = Number(stitchText);
  const colors = colorText ? Number(colorText) : undefined;
  const valid = Number.isFinite(stitches) && stitches > 0;
  const estimate = valid ? estimateEmbroidery({ stitches, colors, quantity }, settings) : null;
  const price = priceText ? Number(priceText) : (estimate?.suggestedPrice ?? 0);
  const evaluation = estimate ? evaluatePrice(price, quantity, estimate, settings) : null;
  const digitizing = withDigitizing ? Number(digitizingText || settings.digitizingMinimum) : 0;
  const total = price * quantity + digitizing;

  const tiers = [1, 3, settings.heads, 25, 50].filter((value, index, all) => all.indexOf(value) === index);
  const fullBatchPrice = valid
    ? estimateEmbroidery({ stitches, colors, quantity: settings.heads }, settings).suggestedPrice
    : 0;

  const message = estimate
    ? [
        `Cotización bordado${logo ? ` "${logo.name}"` : ""}:`,
        `• ${quantity} ${quantity === 1 ? "prenda" : "prendas"} × ${clp(price)} = ${clp(price * quantity)}`,
        ...(digitizing > 0 ? [`• Matriz (pago único): ${clp(digitizing)}`] : []),
        `Total: ${clp(total)}`,
        ...(quantity < settings.heads && fullBatchPrice < price
          ? [`Desde ${settings.heads} prendas el valor baja a ${clp(fullBatchPrice)} c/u.`]
          : []),
      ].join("\n")
    : "";

  function pickLogo(next: Logo | null) {
    setLogo(next);
    if (next) {
      const specs = logoSpecs(next);
      setStitchText(specs.stitches ? String(specs.stitches) : "");
      setColorText(specs.colors ? String(specs.colors) : "");
      setWithDigitizing(false);
    }
    setPriceText("");
  }

  return (
    <div className="mx-auto max-w-4xl pb-8">
      <PageHeader
        title="Cotizador rápido"
        description="Calcula el precio de un bordado en segundos y copia la respuesta para el cliente."
        actions={
          <Link
            to="/settings#costos"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Settings2 size={16} aria-hidden="true" />
            Tarifas
          </Link>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <LogoPicker logo={logo} onPick={pickLogo} />

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-slate-700">Puntadas</span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                value={stitchText}
                onChange={(event) => {
                  setStitchText(event.target.value);
                  setPriceText("");
                }}
                placeholder="Ej: 8500"
                className="w-full rounded-xl border border-slate-300 px-3 py-3 text-lg font-semibold"
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-slate-700">Colores</span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                value={colorText}
                onChange={(event) => {
                  setColorText(event.target.value);
                  setPriceText("");
                }}
                placeholder={String(settings.includedColors)}
                className="w-full rounded-xl border border-slate-300 px-3 py-3 text-lg font-semibold"
              />
            </label>
          </div>

          <div>
            <span className="mb-1 block text-sm font-medium text-slate-700">Prendas</span>
            <QuantityStepper
              value={quantity}
              onChange={(value) => {
                setQuantity(value);
                setPriceText("");
              }}
              min={1}
              max={100000}
              label="prendas"
            />
          </div>

          <div className="rounded-xl border border-slate-200 p-3">
            <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={withDigitizing}
                onChange={(event) => setWithDigitizing(event.target.checked)}
                className="h-5 w-5 rounded border-slate-300"
              />
              Cobrar matriz (digitalizado)
            </label>
            {withDigitizing && (
              <div className="relative mt-2">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">$</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={digitizingText}
                  onChange={(event) => setDigitizingText(event.target.value)}
                  placeholder={String(settings.digitizingMinimum)}
                  className="w-full rounded-lg border border-slate-300 py-2 pl-7 pr-3 text-base"
                />
                <p className="mt-1 text-xs text-slate-500">
                  Desde {clp(settings.digitizingMinimum)}; más si el diseño es complejo.
                </p>
              </div>
            )}
          </div>
        </section>

        <section className="space-y-4">
          {!estimate || !evaluation ? (
            <div className="flex h-full min-h-48 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
              <Calculator size={28} className="mb-2 text-slate-400" aria-hidden="true" />
              Ingresa las puntadas (o elige un logo guardado) para ver el precio.
            </div>
          ) : (
            <>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <p className="text-sm text-slate-500">Precio por prenda</p>
                <div className="mt-1 flex items-end gap-3">
                  <div className="relative w-40">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">$</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={priceText || String(estimate.suggestedPrice)}
                      onChange={(event) => setPriceText(event.target.value)}
                      aria-label="Precio por prenda"
                      className="w-full rounded-xl border border-slate-300 py-2 pl-7 pr-2 text-2xl font-bold text-slate-950"
                    />
                  </div>
                  {priceText && Number(priceText) !== estimate.suggestedPrice && (
                    <button
                      type="button"
                      onClick={() => setPriceText("")}
                      className="pb-2 text-sm font-medium text-indigo-600"
                    >
                      Volver al sugerido ({clp(estimate.suggestedPrice)})
                    </button>
                  )}
                </div>
                {estimate.setupPerUnit > 0 && (
                  <p className="mt-1 text-xs text-slate-500">
                    Incluye {clp(estimate.setupPerUnit)} c/u de puesta en marcha por ser menos de {settings.heads} prendas.
                  </p>
                )}

                <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
                  <Metric label="Total" value={clp(total)} strong />
                  <Metric label="Costo por prenda" value={clp(estimate.costPerUnit)} />
                  <Metric
                    label="Margen"
                    value={`${Math.round(evaluation.marginPercent)} %`}
                    tone={evaluation.belowCost ? "red" : evaluation.belowTarget ? "amber" : "green"}
                  />
                  <Metric label="Ganancia" value={clp(evaluation.profitTotal)} />
                  <Metric
                    label={`Máquina (${estimate.cycles} ${estimate.cycles === 1 ? "pasada" : "pasadas"})`}
                    value={formatMinutes(estimate.machineMinutes)}
                  />
                  <Metric
                    label="Ingreso por hora"
                    value={clp(evaluation.hourlyRevenue)}
                    tone={evaluation.belowTarget ? "amber" : "green"}
                  />
                </dl>
                {evaluation.belowCost ? (
                  <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
                    Con este precio pierdes plata: no cubre el costo de máquina y materiales.
                  </p>
                ) : evaluation.belowTarget ? (
                  <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
                    Bajo tu meta de {clp(settings.targetHourlyRevenue)} por hora de máquina.
                  </p>
                ) : null}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <p className="mb-2 text-sm font-medium text-slate-700">Precio según cantidad</p>
                <ul className="divide-y divide-slate-100 text-sm">
                  {tiers.map((tier) => {
                    const tierEstimate = estimateEmbroidery({ stitches, colors, quantity: tier }, settings);
                    return (
                      <li key={tier} className="flex justify-between py-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setQuantity(tier);
                            setPriceText("");
                          }}
                          className={`text-left ${tier === quantity ? "font-semibold text-indigo-700" : "text-slate-600 hover:text-slate-900"}`}
                        >
                          {tier} {tier === 1 ? "prenda" : "prendas"}
                        </button>
                        <span className="font-semibold text-slate-900">{clp(tierEstimate.suggestedPrice)} c/u</span>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-slate-700">Mensaje para el cliente</p>
                  <CopyButton value={message} label="mensaje" />
                </div>
                <pre className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 font-sans text-sm text-slate-800">{message}</pre>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function Metric({
  label,
  value,
  strong,
  tone,
}: {
  label: string;
  value: string;
  strong?: boolean;
  tone?: "green" | "amber" | "red";
}) {
  const color =
    tone === "red" ? "text-red-700" : tone === "amber" ? "text-amber-700" : tone === "green" ? "text-emerald-700" : "text-slate-900";
  return (
    <div className="rounded-lg bg-slate-50 px-3 py-2">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className={`${strong ? "text-lg font-bold" : "font-semibold"} ${color}`}>{value}</dd>
    </div>
  );
}

/** Buscar un logo guardado para traer sus puntadas y colores. */
function LogoPicker({ logo, onPick }: { logo: Logo | null; onPick: (logo: Logo | null) => void }) {
  const [term, setTerm] = useState("");
  const { data, isFetching } = useLogos({ name: term.trim() || undefined, status: "ACTIVE", limit: 8 });
  const results = term.trim() ? data?.data ?? [] : [];

  if (logo) {
    const specs = logoSpecs(logo);
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl bg-indigo-50 px-3 py-2.5">
        <div className="min-w-0">
          <p className="truncate font-semibold text-indigo-950">{logo.name}</p>
          <p className="text-xs text-indigo-800">
            {logo.customer?.name ?? "Sin cliente"} ·{" "}
            {specs.stitches ? `${specs.stitches.toLocaleString("es-CL")} puntadas` : "sin puntadas registradas"}
            {Number(logo.currentPrice) > 0 && ` · hoy ${clp(Number(logo.currentPrice))}`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onPick(null)}
          aria-label="Quitar logo"
          className="rounded-lg p-1.5 text-indigo-700 hover:bg-indigo-100"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <div className="relative">
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-slate-700">Logo guardado (opcional)</span>
        <span className="relative block">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="Buscar por nombre"
            className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3 text-base sm:text-sm"
          />
        </span>
      </label>
      {term.trim() && (
        <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
          {results.length === 0 ? (
            <li className="px-3 py-2 text-sm text-slate-500">{isFetching ? "Buscando…" : "Sin resultados"}</li>
          ) : (
            results.map((result) => {
              const specs = logoSpecs(result);
              return (
                <li key={result.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onPick(result);
                      setTerm("");
                    }}
                    className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-slate-50"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-slate-900">{result.name}</span>
                      <span className="block truncate text-xs text-slate-500">{result.customer?.name ?? "Sin cliente"}</span>
                    </span>
                    <span className="shrink-0 text-xs text-slate-500">
                      {specs.stitches ? `${specs.stitches.toLocaleString("es-CL")} pt` : "sin puntadas"}
                    </span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}
