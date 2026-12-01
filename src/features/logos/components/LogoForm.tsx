import { useEffect } from "react";

import { useForm, useWatch } from "react-hook-form";

import { zodResolver } from "@hookform/resolvers/zod";

import { useCustomers } from "../../../hooks/useCustomers";

import type { Logo, LogoDetail } from "../../../types";
import { usePricingSettings } from "../../../hooks/usePricing";
import { estimateEmbroidery } from "../../../lib/pricing";

import { logoSchema, type LogoFormData } from "../schemas/logo.schema";

/** Puntadas y colores de la versión vigente (la de número mayor). */
function currentSpecs(logo?: Logo | LogoDetail | null) {
  const versions = logo?.versions ?? [];
  const latest = [...versions].sort((a, b) => b.version - a.version)[0];
  return {
    stitchCount: latest?.stitchCount != null ? String(latest.stitchCount) : "",
    colorCount: latest?.colorCount != null ? String(latest.colorCount) : "",
  };
}

interface LogoFormProps {
  logo?: Logo | LogoDetail | null;
  loading?: boolean;
  serverError?: string | null;
  onSubmit: (data: LogoFormData) => void | Promise<void>;
  onCancel: () => void;
  /** Cliente preseleccionado al crear un logo (p. ej. desde la ficha del cliente). */
  defaultCustomerId?: string;
}

export function LogoForm({
  logo,
  loading = false,
  serverError,
  onSubmit,
  onCancel,
  defaultCustomerId,
}: LogoFormProps) {
  const { data: customersData, isLoading: customersLoading } = useCustomers({
    page: 1,
    limit: 100,
    status: "ACTIVE",
  });

  const customers = customersData?.data ?? [];

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    control,
    formState: { errors },
  } = useForm<LogoFormData>({
    resolver: zodResolver(logoSchema),
    defaultValues: {
      name: "",
      customerId: "",
      description: "",
      currentPrice: "0",
      stitchCount: "",
      colorCount: "",
    },
  });

  const { data: pricing } = usePricingSettings();
  const [stitchText, colorText] = useWatch({ control, name: ["stitchCount", "colorCount"] });
  const stitches = Number(stitchText);
  const suggested =
    pricing && stitchText && Number.isFinite(stitches) && stitches > 0
      ? estimateEmbroidery(
          { stitches, colors: colorText ? Number(colorText) : undefined, quantity: pricing.heads },
          pricing,
        ).listPrice
      : null;

  useEffect(() => {
    reset({
      name: logo?.name ?? "",
      customerId: logo?.customerId ?? defaultCustomerId ?? "",
      description: logo?.description ?? "",
      currentPrice: logo?.currentPrice ?? "0",
      ...currentSpecs(logo),
    });
    // Se vuelve a aplicar cuando cargan los clientes para que el select muestre el correcto.
  }, [logo, reset, defaultCustomerId, customersLoading]);

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {serverError && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {serverError}
        </div>
      )}

      <div className="grid gap-5 md:grid-cols-2">
        {/* Nombre */}

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">
            Nombre del logo
          </label>

          <input
            {...register("name")}
            disabled={loading}
            placeholder="Ej: Logo Nike"
            className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-100"
          />

          {errors.name && (
            <p className="mt-1 text-sm text-red-600">{errors.name.message}</p>
          )}
        </div>

        {/* Cliente */}

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">
            Cliente
          </label>

          <select
            {...register("customerId")}
            disabled={loading || customersLoading}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-100"
          >
            <option value="">Sin cliente</option>

            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.name}
                {customer.companyName ? ` — ${customer.companyName}` : ""}
              </option>
            ))}
          </select>

          {errors.customerId && (
            <p className="mt-1 text-sm text-red-600">
              {errors.customerId.message}
            </p>
          )}
        </div>

        {/* Puntadas y colores */}

        <div className="grid grid-cols-2 gap-3 md:col-span-2 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Puntadas</label>
            <input
              {...register("stitchCount")}
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              disabled={loading}
              placeholder="Ej: 8500"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-100"
            />
            {errors.stitchCount && <p className="mt-1 text-sm text-red-600">{errors.stitchCount.message}</p>}
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Colores</label>
            <input
              {...register("colorCount")}
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              disabled={loading}
              placeholder="Ej: 3"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-100"
            />
            {errors.colorCount && <p className="mt-1 text-sm text-red-600">{errors.colorCount.message}</p>}
          </div>
          <p className="col-span-2 -mt-1 text-xs text-slate-500">
            Están en el archivo del diseño. Con ellos la app sugiere el precio y calcula el tiempo de máquina.
          </p>
        </div>

        {/* Precio */}

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">
            Precio actual
          </label>

          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">
              $
            </span>

            <input
              {...register("currentPrice")}
              type="number"
              min="0"
              step="1"
              disabled={loading}
              placeholder="0"
              className="w-full rounded-lg border border-slate-300 py-2.5 pl-8 pr-3 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-100"
            />
          </div>

          {suggested !== null ? (
            <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
              Sugerido desde {pricing?.heads} prendas:{" "}
              <strong className="text-slate-800">
                {new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(suggested)}
              </strong>
              <button
                type="button"
                onClick={() => setValue("currentPrice", String(suggested), { shouldDirty: true, shouldValidate: true })}
                className="font-semibold text-indigo-600"
              >
                Usar
              </button>
            </p>
          ) : (
            <p className="mt-1 text-xs text-slate-500">
              Este precio corresponde al valor actual del logo para nuevos
              trabajos.
            </p>
          )}

          {errors.currentPrice && (
            <p className="mt-1 text-sm text-red-600">
              {errors.currentPrice.message}
            </p>
          )}
        </div>

        {/* Descripción */}

        <div className="md:col-span-2">
          <label className="mb-1 block text-sm font-medium text-slate-700">
            Descripción
          </label>

          <textarea
            {...register("description")}
            disabled={loading}
            rows={4}
            placeholder="Información adicional del logo..."
            className="w-full resize-none rounded-lg border border-slate-300 px-3 py-2.5 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-100"
          />

          {errors.description && (
            <p className="mt-1 text-sm text-red-600">
              {errors.description.message}
            </p>
          )}
        </div>
      </div>

      <div className="flex justify-end gap-3 border-t pt-5">
        <button
          type="button"
          onClick={onCancel}
          disabled={loading}
          className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
        >
          Cancelar
        </button>

        <button
          type="submit"
          disabled={loading}
          className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Guardando..." : logo ? "Guardar cambios" : "Crear logo"}
        </button>
      </div>
    </form>
  );
}
