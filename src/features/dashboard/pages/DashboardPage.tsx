import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  AlarmClock,
  ArrowRight,
  CalendarClock,
  CalendarX,
  ClipboardList,
  CircleAlert,
  FileClock,
  MessageSquareQuote,
  PackageCheck,
  RefreshCw,
} from "lucide-react";

import { useAuth } from "../../../auth/AuthContext";
import { useDashboardSummary } from "../../../hooks/useDashboard";
import { getApiErrorMessage } from "../../../lib/getApiErrorMessage";
import type { DashboardSummary } from "../../../types";

/* ============================================================
 * FORMATO
 * ============================================================ */

const currency = new Intl.NumberFormat("es-CL", {
  style: "currency",
  currency: "CLP",
  maximumFractionDigits: 0,
});

function money(value: number) {
  return currency.format(value);
}

/** $1,2 M · $860 mil · $14.400 */
function compactMoney(value: number) {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `$${(value / 1_000_000).toLocaleString("es-CL", { maximumFractionDigits: 1 })} M`;
  if (abs >= 10_000) return `$${Math.round(value / 1_000).toLocaleString("es-CL")} mil`;
  return money(value);
}

function compactNumber(value: number) {
  if (value >= 1_000_000) return `${(value / 1_000_000).toLocaleString("es-CL", { maximumFractionDigits: 2 })} M`;
  if (value >= 10_000) return `${Math.round(value / 1_000).toLocaleString("es-CL")} mil`;
  return value.toLocaleString("es-CL");
}

function percent(value: number | null) {
  return value === null ? "—" : `${Math.round(value)} %`;
}

const STATUS_LABELS: Record<string, string> = {
  PENDING: "Pendiente",
  IN_PROGRESS: "En producción",
  READY: "Listo",
  DELIVERED: "Entregado",
};

function todayInChile() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago" }).format(new Date());
}

function daysBetween(fromIso: string, toIso: string) {
  return Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / 86_400_000);
}

function threeDaysAgo() {
  const date = new Date(Date.now() - 3 * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago" }).format(date);
}

/* ============================================================
 * PAGE
 * ============================================================ */

export function DashboardPage() {
  const { user } = useAuth();
  const { data, isLoading, isError, error, refetch, isFetching, dataUpdatedAt } = useDashboardSummary();

  const todayLabel = new Intl.DateTimeFormat("es-CL", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "America/Santiago",
  }).format(new Date());

  return (
    <div className="space-y-5 sm:space-y-6">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-950">
            Hola{user?.firstName ? `, ${user.firstName}` : ""}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 first-letter:uppercase">{todayLabel}</p>
        </div>
        <div className="flex items-center gap-2">
          {dataUpdatedAt > 0 && (
            <span className="hidden text-xs text-slate-400 sm:inline">
              Actualizado{" "}
              {new Intl.DateTimeFormat("es-CL", { timeStyle: "short" }).format(new Date(dataUpdatedAt))}
            </span>
          )}
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            aria-label="Actualizar indicadores"
            className="rounded-lg border border-slate-200 bg-white p-2.5 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={16} className={isFetching ? "animate-spin" : ""} aria-hidden="true" />
          </button>
        </div>
      </header>

      {isLoading ? (
        <DashboardSkeleton />
      ) : isError || !data ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          No pudimos cargar los indicadores. {getApiErrorMessage(error)}
        </div>
      ) : (
        <DashboardContent data={data} />
      )}
    </div>
  );
}

function DashboardContent({ data }: { data: DashboardSummary }) {
  return (
    <>
      <TodayActions data={data} />
      <KpiRow data={data} />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <ProductionCard data={data} />
        <div className="space-y-5">
          <UpcomingCard data={data} />
          <CollectionsCard data={data} />
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <RevenueTrendCard data={data} />
        <TopCustomersCard data={data} />
      </div>

      <p className="text-center text-xs text-slate-400">
        Facturación en valores netos (sin IVA).{" "}
        <Link to="/reports" className="font-medium text-indigo-600 hover:text-indigo-800">
          Ver reportes detallados
        </Link>
      </p>
    </>
  );
}

/* ============================================================
 * HOY: lo que requiere atención
 * ============================================================ */

function TodayActions({ data }: { data: DashboardSummary }) {
  const t = data.today;
  type Action = {
    label: string;
    value: number;
    to: string;
    icon: ReactNode;
    tone: "danger" | "warning" | "neutral";
    hidden?: boolean;
  };
  const allActions: Action[] = [
    { label: "Atrasados", value: t.overdue, to: "/orders?deadline=overdue", icon: <CircleAlert size={18} />, tone: t.overdue ? "danger" : "neutral" },
    { label: "Entregar hoy", value: t.dueToday, to: "/orders?deadline=today", icon: <CalendarClock size={18} />, tone: t.dueToday ? "warning" : "neutral" },
    { label: "Vencen en 3 días", value: t.atRisk, to: "/orders?deadline=soon", icon: <AlarmClock size={18} />, tone: "neutral" },
    { label: "Listos para entregar", value: t.readyToDeliver, to: "/orders?status=READY", icon: <PackageCheck size={18} />, tone: "neutral" },
    { label: "Cotizaciones sin respuesta", value: t.staleQuotes, to: `/orders?status=QUOTE&orderedTo=${threeDaysAgo()}`, icon: <MessageSquareQuote size={18} />, tone: "neutral" },
    { label: "Documentos por emitir", value: t.taxPending, to: "/billing", icon: <FileClock size={18} />, tone: t.taxPending ? "warning" : "neutral" },
    { label: "Sin detalle", value: t.missingDetail ?? 0, to: "/orders?missingDetail=true", icon: <ClipboardList size={18} />, tone: "warning", hidden: !t.missingDetail },
    { label: "Sin fecha de entrega", value: t.noDate ?? 0, to: "/orders?noDate=true", icon: <CalendarX size={18} />, tone: "warning", hidden: !t.noDate },
  ];
  const actions = allActions.filter((action) => !action.hidden);

  const allClear = actions.every((action) => action.value === 0);

  const toneClass = {
    danger: "border-red-200 bg-red-50 text-red-800 hover:border-red-300",
    warning: "border-amber-200 bg-amber-50 text-amber-900 hover:border-amber-300",
    neutral: "border-slate-200 bg-white text-slate-800 hover:border-slate-300",
  };

  return (
    <section aria-labelledby="today-title">
      <h2 id="today-title" className="mb-2 text-sm font-semibold text-slate-700">
        Requiere atención hoy
      </h2>
      {allClear ? (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          Todo al día: no hay pedidos atrasados, entregas para hoy ni pendientes administrativos.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-8">
          {actions.map((action) => (
            <Link
              key={action.label}
              to={action.to}
              className={`group flex flex-col justify-between rounded-xl border p-3 transition ${toneClass[action.tone]} ${
                action.value === 0 ? "hidden opacity-60 sm:flex" : ""
              }`}
            >
              <span className="flex items-center gap-1.5 text-xs font-medium" aria-hidden="false">
                <span aria-hidden="true">{action.icon}</span>
                {action.label}
              </span>
              <span className="mt-1 flex items-center justify-between">
                <span className="text-2xl font-bold">{action.value}</span>
                <ArrowRight size={16} className="opacity-50 transition group-hover:translate-x-0.5" aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}

/* ============================================================
 * KPI PRINCIPALES
 * ============================================================ */

function KpiRow({ data }: { data: DashboardSummary }) {
  const { onTime, revenue, receivables, quotes } = data.kpis;

  const onTimeTone =
    onTime.rate === null ? "neutral" : onTime.rate >= onTime.target ? "good" : onTime.rate >= onTime.target - 10 ? "warn" : "bad";

  // Cobrable ahora = pedidos listos o entregados con saldo. Lo de pedidos en
  // curso se cobra al terminar, así que se muestra aparte.
  const inProgressBalance = Math.max(0, receivables.total - receivables.readyOrDelivered);

  return (
    <section className="grid grid-cols-2 gap-3 xl:grid-cols-4" aria-label="Indicadores principales">
      <Kpi
        label="Entregas a tiempo"
        value={percent(onTime.rate)}
        tone={onTimeTone}
        detail={
          onTime.delivered === 0
            ? `Sin entregas con fecha prometida en ${onTime.windowDays} días`
            : `${onTime.onTime} de ${onTime.delivered} · meta ${onTime.target} %`
        }
        footnote={
          onTime.deliveredTotal > onTime.delivered
            ? `${onTime.deliveredTotal - onTime.delivered} entregas sin fecha prometida no se miden`
            : undefined
        }
      />
      <Kpi
        label="Facturación del mes"
        value={compactMoney(revenue.monthToDate)}
        tone={revenue.variation === null ? "neutral" : revenue.variation >= 0 ? "good" : "bad"}
        detail={
          revenue.variation === null
            ? `${revenue.orders} pedidos · neto`
            : `${revenue.variation >= 0 ? "+" : ""}${Math.round(revenue.variation)} % vs mismo período del mes anterior`
        }
      />
      <Kpi
        label="Por cobrar ahora"
        value={compactMoney(receivables.readyOrDelivered)}
        tone={receivables.over30Days > 0 ? "bad" : receivables.readyOrDelivered > 0 ? "warn" : "good"}
        detail={
          receivables.over30Days > 0
            ? `${compactMoney(receivables.over30Days)} con más de 30 días`
            : "Pedidos listos o entregados con saldo"
        }
        footnote={
          inProgressBalance > 0
            ? `+ ${compactMoney(inProgressBalance)} de pedidos en curso`
            : undefined
        }
      />
      <Kpi
        label="Conversión de cotizaciones"
        value={percent(quotes.conversion)}
        tone={quotes.conversion === null ? "neutral" : quotes.conversion >= 50 ? "good" : "warn"}
        detail={
          quotes.issued === 0
            ? `Sin cotizaciones en ${quotes.windowDays} días`
            : `${quotes.accepted} de ${quotes.issued} aceptadas · ${quotes.windowDays} días`
        }
        footnote={quotes.openCount > 0 ? `${quotes.openCount} abiertas por ${compactMoney(quotes.openAmount)}` : undefined}
      />
    </section>
  );
}

function Kpi({
  label,
  value,
  detail,
  footnote,
  tone,
}: {
  label: string;
  value: string;
  detail: string;
  footnote?: string;
  tone: "good" | "warn" | "bad" | "neutral";
}) {
  const accent = {
    good: "bg-emerald-500",
    warn: "bg-amber-500",
    bad: "bg-red-500",
    neutral: "bg-slate-300",
  }[tone];

  const detailColor = {
    good: "text-emerald-700",
    warn: "text-amber-700",
    bad: "text-red-700",
    neutral: "text-slate-500",
  }[tone];

  return (
    <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <span className={`absolute inset-y-0 left-0 w-1 ${accent}`} aria-hidden="true" />
      <p className="text-xs font-medium text-slate-500 sm:text-sm">{label}</p>
      <p className="mt-1 truncate text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">{value}</p>
      <p className={`mt-1 text-xs font-medium ${detailColor}`}>{detail}</p>
      {footnote && <p className="mt-0.5 text-xs text-slate-400">{footnote}</p>}
    </div>
  );
}

/* ============================================================
 * PRODUCCIÓN
 * ============================================================ */

function ProductionCard({ data }: { data: DashboardSummary }) {
  const p = data.production;
  const useStitches = p.pendingStitches > 0;
  const rows = [
    ...p.machines.map((machine) => ({
      key: machine.id,
      label: machine.name,
      hint: machine.status === "MAINTENANCE" ? "En mantención" : machine.jobs > 0 ? `${machine.jobs} trabajos` : "Sin trabajos",
      value: useStitches ? machine.stitches : machine.units,
      warning: machine.status === "MAINTENANCE",
    })),
    {
      key: "unassigned",
      label: "Sin asignar a máquina",
      hint: "Pendiente de planificar",
      value: useStitches ? p.unassignedStitches : p.unassignedUnits,
      warning: true,
    },
  ];
  const max = Math.max(1, ...rows.map((row) => row.value));
  const maxWeek = Math.max(1, ...p.weeklyUnits.map((week) => week.units));
  const lastWeek = p.weeklyUnits.at(-2)?.units ?? 0;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-slate-900">Carga de producción</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            {useStitches && `${compactNumber(p.pendingStitches)} puntadas · `}
            {p.pendingUnits.toLocaleString("es-CL")} unidades por bordar
          </p>
        </div>
        <Link to="/production" className="shrink-0 text-sm font-medium text-indigo-600 hover:text-indigo-800">
          Producción →
        </Link>
      </div>

      {p.linesWithoutStitches > 0 && (
        <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
          {p.linesWithoutStitches} bordado(s) en curso no tienen puntadas registradas en su logo.
          Regístralas en cada versión del logo para medir la carga real de las máquinas.
        </p>
      )}

      {p.pendingUnits === 0 ? (
        <p className="mt-4 rounded-lg bg-slate-50 px-3 py-6 text-center text-sm text-slate-500">
          No hay unidades pendientes de bordar.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {rows
            .filter((row) => row.key !== "unassigned" || row.value > 0)
            .map((row) => (
              <li key={row.key}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate font-medium text-slate-800">
                    {row.label} <span className="font-normal text-slate-400">· {row.hint}</span>
                  </span>
                  <span className="shrink-0 text-slate-600">
                    {useStitches ? `${compactNumber(row.value)} pts` : `${row.value.toLocaleString("es-CL")} u.`}
                  </span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${row.warning ? "bg-amber-400" : "bg-indigo-500"}`}
                    style={{ width: `${row.value > 0 ? Math.max(2, (row.value / max) * 100) : 0}%` }}
                  />
                </div>
              </li>
            ))}
        </ul>
      )}

      <div className="mt-5 border-t border-slate-100 pt-4">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-sm font-medium text-slate-700">Unidades bordadas por semana</p>
          <p className="text-xs text-slate-500">Semana pasada: {lastWeek.toLocaleString("es-CL")}</p>
        </div>
        <WeeklyBars
          values={p.weeklyUnits.map((week) => ({ label: week.week, value: week.units }))}
          max={maxWeek}
          format={(value) => `${value.toLocaleString("es-CL")} u.`}
        />
        <p className="mt-3 text-sm text-slate-600">
          Tiempo de ciclo promedio:{" "}
          <strong className="text-slate-900">
            {p.cycleTimeDays === null ? "—" : `${p.cycleTimeDays.toLocaleString("es-CL", { maximumFractionDigits: 1 })} días`}
          </strong>
          <span className="text-slate-400"> · de aceptado a entregado, {p.cycleSample} pedidos en 90 días</span>
        </p>
      </div>
    </section>
  );
}

function WeeklyBars({
  values,
  max,
  format,
  muted = false,
}: {
  values: Array<{ label: string; value: number }>;
  max: number;
  format: (value: number) => string;
  muted?: boolean;
}) {
  const weekLabel = (iso: string) =>
    new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

  return (
    <div className="mt-3">
      <div className="flex h-24 items-end gap-1.5" role="img" aria-label="Gráfico semanal de las últimas 8 semanas">
        {values.map((item, index) => {
          const current = index === values.length - 1;
          return (
            <div key={item.label} className="flex h-full flex-1 flex-col justify-end" title={`Semana del ${weekLabel(item.label)}: ${format(item.value)}`}>
              <div
                className={`rounded-t ${current ? (muted ? "bg-slate-400" : "bg-indigo-500") : muted ? "bg-slate-200" : "bg-indigo-200"}`}
                style={{ height: `${Math.max(item.value > 0 ? 4 : 1, (item.value / max) * 100)}%` }}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-1 flex gap-1.5 text-[10px] text-slate-400">
        {values.map((item, index) => (
          <span key={item.label} className="flex-1 truncate text-center">
            {index % 2 === 1 || index === values.length - 1 ? weekLabel(item.label) : ""}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ============================================================
 * ENTREGAS Y COBRANZA
 * ============================================================ */

function UpcomingCard({ data }: { data: DashboardSummary }) {
  const today = todayInChile();

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold text-slate-900">Próximas entregas</h2>
        <Link to="/orders" className="text-sm font-medium text-indigo-600 hover:text-indigo-800">
          Pedidos →
        </Link>
      </div>

      {data.upcoming.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">
          No hay pedidos activos con fecha de entrega. Registrar la fecha prometida permite medir y anticipar atrasos.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-slate-100">
          {data.upcoming.map((order) => {
            const diff = order.promisedAt ? daysBetween(today, order.promisedAt) : null;
            const late = diff !== null && diff < 0;
            const label =
              diff === null
                ? "Sin fecha"
                : late
                  ? `Atrasado ${Math.abs(diff)} d`
                  : diff === 0
                    ? "Hoy"
                    : diff === 1
                      ? "Mañana"
                      : `En ${diff} días`;
            const tone = late
              ? "bg-red-100 text-red-800"
              : diff !== null && diff <= 1
                ? "bg-amber-100 text-amber-800"
                : "bg-slate-100 text-slate-700";

            return (
              <li key={order.id}>
                <Link to={`/orders/${order.id}`} className="flex items-center justify-between gap-3 py-2.5 hover:bg-slate-50">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">
                      #{order.orderNumber} {order.customer.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {STATUS_LABELS[order.status]}
                      {!order.hasDetail && " · sin detalle"}
                    </p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>{label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function CollectionsCard({ data }: { data: DashboardSummary }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold text-slate-900">Cobranza prioritaria</h2>
        <Link to="/payments" className="text-sm font-medium text-indigo-600 hover:text-indigo-800">
          Pagos →
        </Link>
      </div>

      {data.collections.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">No hay saldos pendientes.</p>
      ) : (
        <ul className="mt-2 divide-y divide-slate-100">
          {data.collections.map((row) => (
            <li key={row.id}>
              <Link to={`/orders/${row.id}`} className="flex items-center justify-between gap-3 py-2.5 hover:bg-slate-50">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">
                    #{row.orderNumber} {row.customer}
                  </p>
                  <p className="text-xs text-slate-500">
                    {STATUS_LABELS[row.status] ?? row.status}
                    {row.ageDays > 0 && ` · hace ${row.ageDays} días`}
                  </p>
                </div>
                <span className={`shrink-0 text-sm font-semibold ${row.ageDays > 30 ? "text-red-700" : "text-slate-900"}`}>
                  {money(row.balance)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ============================================================
 * VENTAS
 * ============================================================ */

function RevenueTrendCard({ data }: { data: DashboardSummary }) {
  const weeks = data.sales.weeklyRevenue;
  const max = Math.max(1, ...weeks.map((week) => week.amount));
  const total = weeks.reduce((sum, week) => sum + week.amount, 0);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-semibold text-slate-900">Facturación por semana</h2>
        <p className="text-xs text-slate-500">8 semanas · {compactMoney(total)} neto</p>
      </div>
      <WeeklyBars
        values={weeks.map((week) => ({ label: week.week, value: week.amount }))}
        max={max}
        format={money}
        muted
      />
    </section>
  );
}

function TopCustomersCard({ data }: { data: DashboardSummary }) {
  const top = data.sales.topCustomers;
  const topShare = top[0]?.share ?? 0;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-semibold text-slate-900">Clientes principales del mes</h2>
        <Link to="/customers" className="text-sm font-medium text-indigo-600 hover:text-indigo-800">
          Clientes →
        </Link>
      </div>

      {top.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">Aún no hay pedidos confirmados este mes.</p>
      ) : (
        <>
          <ul className="mt-3 space-y-2.5">
            {top.map((customer) => (
              <li key={customer.id}>
                <Link to={`/customers/${customer.id}`} className="block hover:text-indigo-700">
                  <div className="flex justify-between gap-3 text-sm">
                    <span className="truncate font-medium text-slate-800">{customer.name}</span>
                    <span className="shrink-0 text-slate-600">
                      {compactMoney(customer.amount)} · {Math.round(customer.share)} %
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-slate-400" style={{ width: `${Math.max(2, customer.share)}%` }} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          {topShare >= 40 && (
            <p className="mt-3 text-xs text-amber-700">
              Un solo cliente concentra el {Math.round(topShare)} % de la facturación del mes: depender de él es un riesgo.
            </p>
          )}
        </>
      )}
    </section>
  );
}

/* ============================================================
 * CARGA
 * ============================================================ */

function DashboardSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Cargando indicadores">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="h-20 animate-pulse rounded-xl bg-slate-100" />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-28 animate-pulse rounded-xl bg-slate-100" />
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="h-80 animate-pulse rounded-2xl bg-slate-100" />
        <div className="h-80 animate-pulse rounded-2xl bg-slate-100" />
      </div>
    </div>
  );
}
