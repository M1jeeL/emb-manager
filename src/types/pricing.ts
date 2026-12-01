/** Debe coincidir con PricingSettings de la API (organization/pricing-settings.ts). */
export interface PricingCost {
  name: string;
  amount: number;
}

export interface PricingSettings {
  monthlyCosts: PricingCost[];
  productiveHoursPerMonth: number;

  rpm: number;
  efficiencyPercent: number;
  heads: number;
  colorChangeMinutes: number;
  loadMinutesPerCycle: number;

  materialsIncludeVat: boolean;
  threadConePrice: number;
  threadConeMeters: number;
  bobbinConePrice: number;
  bobbinConeMeters: number;
  threadMetersPer1000: number;
  bobbinMetersPer1000: number;
  stabilizerRollPrice: number;
  stabilizerRollWidthCm: number;
  stabilizerRollLengthM: number;
  stabilizerPieceCm: number;

  basePrice: number;
  pricePer1000: number;
  includedColors: number;
  pricePerExtraColor: number;
  minimumPrice: number;
  setupFee: number;
  digitizingMinimum: number;
  targetHourlyRevenue: number;
  roundTo: number;
}
