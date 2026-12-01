/** Fechas de entrega en hora de Chile (YYYY-MM-DD). */

const TIME_ZONE = "America/Santiago";
const DEFAULT_DAYS_KEY = "emb-manager:default-delivery-days";

export const DELIVERY_PRESETS = [
  { days: 0, label: "Hoy" },
  { days: 1, label: "Mañana" },
  { days: 3, label: "3 días" },
  { days: 7, label: "1 semana" },
  { days: 14, label: "2 semanas" },
] as const;

export function todayLocal() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(new Date());
}

/** Suma días a hoy; si cae domingo, pasa al lunes (el taller no entrega domingos). */
export function deliveryDateIn(days: number) {
  const [year, month, day] = todayLocal().split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  if (days > 0 && date.getUTCDay() === 0) date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

export function formatDeliveryDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const label = new Intl.DateTimeFormat("es-CL", {
    weekday: "long",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(date);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** Plazo por defecto: el último que se eligió con un botón rápido (1 semana si no hay). */
export function defaultDeliveryDays() {
  try {
    const stored = Number(window.localStorage.getItem(DEFAULT_DAYS_KEY));
    if (DELIVERY_PRESETS.some((preset) => preset.days === stored) && stored > 0) return stored;
  } catch {
    // Sin almacenamiento: se usa el valor por defecto.
  }
  return 7;
}

export function rememberDeliveryDays(days: number) {
  try {
    if (days > 0) window.localStorage.setItem(DEFAULT_DAYS_KEY, String(days));
  } catch {
    // Ignorado: solo es una preferencia.
  }
}

export function defaultDeliveryDate() {
  return deliveryDateIn(defaultDeliveryDays());
}
