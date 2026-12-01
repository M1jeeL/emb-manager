/**
 * Costo y precio sugerido de un bordado.
 *
 * El costo principal es el tiempo de máquina: una pasada ocupa todos los
 * cabezales aunque se borde una sola prenda. Por eso los pedidos chicos
 * llevan un cargo de puesta en marcha repartido entre sus prendas.
 */
import type { PricingSettings } from "../types";

const VAT = 1.19;

export interface EmbroideryInput {
  stitches: number;
  colors?: number;
  /** Prendas con este bordado en el pedido. */
  quantity: number;
}

export interface EmbroideryEstimate {
  /** Precio sugerido por prenda. */
  suggestedPrice: number;
  /** Precio de lista sin cargo de puesta en marcha. */
  listPrice: number;
  setupPerUnit: number;
  costPerUnit: number;
  materialPerUnit: number;
  machineMinutes: number;
  cycles: number;
  cycleMinutes: number;
  /** Costo de la máquina por minuto (costos fijos / horas productivas). */
  costPerMinute: number;
}

export interface PriceEvaluation {
  marginPercent: number;
  profitTotal: number;
  hourlyRevenue: number;
  belowTarget: boolean;
  belowCost: boolean;
}

export function monthlyFixedCosts(settings: PricingSettings) {
  return settings.monthlyCosts.reduce((sum, cost) => sum + cost.amount, 0);
}

export function costPerMachineMinute(settings: PricingSettings) {
  const minutes = Math.max(1, settings.productiveHoursPerMonth * 60);
  return monthlyFixedCosts(settings) / minutes;
}

/** Costo de hilo (superior + bobina) por cada 1.000 puntadas, y de entretela por prenda. */
export function materialCosts(settings: PricingSettings) {
  const vat = settings.materialsIncludeVat ? 1 : VAT;
  const threadPerMeter = (settings.threadConePrice * vat) / Math.max(1, settings.threadConeMeters);
  const bobbinPerMeter = (settings.bobbinConePrice * vat) / Math.max(1, settings.bobbinConeMeters);
  const threadPer1000 =
    settings.threadMetersPer1000 * threadPerMeter + settings.bobbinMetersPer1000 * bobbinPerMeter;
  const rollArea = (settings.stabilizerRollWidthCm / 100) * settings.stabilizerRollLengthM;
  const pieceArea = (settings.stabilizerPieceCm / 100) ** 2;
  const stabilizerPerPiece = rollArea > 0 ? (settings.stabilizerRollPrice / rollArea) * pieceArea : 0;
  return { threadPer1000, stabilizerPerPiece };
}

function roundUp(value: number, step: number) {
  const unit = Math.max(1, step);
  return Math.ceil(value / unit) * unit;
}

export function estimateEmbroidery(input: EmbroideryInput, settings: PricingSettings): EmbroideryEstimate {
  const stitches = Math.max(0, input.stitches);
  const colors = Math.max(1, input.colors ?? settings.includedColors);
  const quantity = Math.max(1, Math.round(input.quantity));
  const heads = Math.max(1, Math.round(settings.heads));

  const stitchesPerMinute = Math.max(1, settings.rpm * (settings.efficiencyPercent / 100));
  const cycleMinutes =
    stitches / stitchesPerMinute +
    Math.max(0, colors - 1) * settings.colorChangeMinutes +
    settings.loadMinutesPerCycle;
  const cycles = Math.ceil(quantity / heads);
  const machineMinutes = cycles * cycleMinutes;
  const costPerMinute = costPerMachineMinute(settings);

  const { threadPer1000, stabilizerPerPiece } = materialCosts(settings);
  const materialPerUnit = (stitches / 1000) * threadPer1000 + stabilizerPerPiece;
  const costPerUnit = (machineMinutes * costPerMinute) / quantity + materialPerUnit;

  const extraColors = Math.max(0, colors - settings.includedColors);
  const listPrice = roundUp(
    Math.max(
      settings.minimumPrice,
      settings.basePrice + (stitches / 1000) * settings.pricePer1000 + extraColors * settings.pricePerExtraColor,
    ),
    settings.roundTo,
  );
  const setupPerUnit = quantity < heads ? settings.setupFee / quantity : 0;
  const suggestedPrice = roundUp(listPrice + setupPerUnit, settings.roundTo);

  return {
    suggestedPrice,
    listPrice,
    setupPerUnit,
    costPerUnit,
    materialPerUnit,
    machineMinutes,
    cycles,
    cycleMinutes,
    costPerMinute,
  };
}

/** Rentabilidad de cobrar `price` por prenda. */
export function evaluatePrice(
  price: number,
  quantity: number,
  estimate: EmbroideryEstimate,
  settings: PricingSettings,
): PriceEvaluation {
  const units = Math.max(1, quantity);
  const revenue = price * units;
  const hourlyRevenue = estimate.machineMinutes > 0 ? (revenue / estimate.machineMinutes) * 60 : 0;
  return {
    marginPercent: price > 0 ? ((price - estimate.costPerUnit) / price) * 100 : -100,
    profitTotal: (price - estimate.costPerUnit) * units,
    hourlyRevenue,
    belowTarget: hourlyRevenue < settings.targetHourlyRevenue,
    belowCost: price < estimate.costPerUnit,
  };
}

/** Puntadas y colores de la versión vigente de un logo del listado. */
export function logoSpecs(logo: { versions?: Array<{ stitchCount: number | null; colorCount?: number | null }> } | null | undefined) {
  const version = logo?.versions?.[0];
  return {
    stitches: version?.stitchCount ?? null,
    colors: version?.colorCount ?? null,
  };
}

export function formatMinutes(minutes: number) {
  if (minutes < 60) return `${Math.max(1, Math.round(minutes))} min`;
  const hours = Math.floor(minutes / 60);
  const rest = Math.round(minutes % 60);
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}
