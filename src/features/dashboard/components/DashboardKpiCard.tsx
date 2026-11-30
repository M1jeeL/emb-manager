interface DashboardKpiCardProps {
  label: string;
  value: string | number;
  description?: string;
  variation?: number | null;
  icon: string;
}

export function DashboardKpiCard({
  label,
  value,
  description,
  variation,
  icon,
}: DashboardKpiCardProps) {
  const variationClass =
    variation === null || variation === undefined
      ? "text-slate-500"
      : variation > 0
        ? "text-emerald-600"
        : variation < 0
          ? "text-red-600"
          : "text-slate-500";

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500 sm:text-sm">{label}</p>

          <p className="mt-1.5 truncate text-xl font-bold tracking-tight text-slate-950 sm:mt-2 sm:text-2xl">
            {value}
          </p>

          {description && (
            <p className="mt-1 text-xs text-slate-500">{description}</p>
          )}

          {variation !== undefined && (
            <p className={`mt-3 text-xs font-semibold ${variationClass}`}>
              {variation === null
                ? "Sin período anterior"
                : `${variation > 0 ? "+" : ""}${variation.toFixed(1)}% vs período anterior`}
            </p>
          )}
        </div>

        <div className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-lg text-blue-700 sm:flex">
          {icon}
        </div>
      </div>
    </div>
  );
}
