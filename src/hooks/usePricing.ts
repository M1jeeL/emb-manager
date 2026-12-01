import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { logosApi } from "../api/logos";

import { organizationApi } from "../api/organization.api";
import type { PricingSettings } from "../types";

export const pricingKeys = { settings: ["pricing-settings"] as const };

/** Costos y tarifas del taller. Cambian poco: se guardan en caché por 10 minutos. */
export function usePricingSettings(enabled = true) {
  return useQuery({
    queryKey: pricingKeys.settings,
    queryFn: organizationApi.getPricing,
    staleTime: 10 * 60 * 1000,
    enabled,
  });
}

export function useUpdatePricingSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: Partial<PricingSettings>) => organizationApi.updatePricing(payload),
    onSuccess: (settings) => queryClient.setQueryData(pricingKeys.settings, settings),
  });
}

export interface OrderPricingContext {
  settings: PricingSettings;
  specs: Map<string, { stitches: number | null; colors: number | null }>;
  /** Prendas con cada logo en todo el pedido (se bordan juntas). */
  totals: Map<string, number>;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Datos para el precio sugerido de los bordados de un pedido. */
export function useOrderPricing(
  entries: Array<{ logoId?: string; quantity: number }>,
  enabled = true,
): OrderPricingContext | undefined {
  const ids = [...new Set(entries.map((entry) => entry.logoId).filter((id): id is string => !!id && UUID.test(id)))].sort();
  const settings = usePricingSettings(enabled);
  const specs = useQuery({
    queryKey: ["logos", "specs", ids.join(",")],
    queryFn: () => logosApi.specs(ids),
    enabled: enabled && ids.length > 0,
    staleTime: 60 * 1000,
    placeholderData: keepPreviousData,
  });

  if (!settings.data) return undefined;

  const totals = new Map<string, number>();
  for (const entry of entries) {
    if (!entry.logoId) continue;
    totals.set(entry.logoId, (totals.get(entry.logoId) ?? 0) + Math.max(0, entry.quantity));
  }

  return {
    settings: settings.data,
    specs: new Map(
      (specs.data ?? []).map((spec) => [spec.id, { stitches: spec.stitchCount, colors: spec.colorCount }]),
    ),
    totals,
  };
}
