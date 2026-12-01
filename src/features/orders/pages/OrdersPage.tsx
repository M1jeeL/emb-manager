import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AlertTriangle, ChevronRight, ReceiptText, Search, SlidersHorizontal, X } from "lucide-react";

import { useCustomer } from "../../../hooks/useCustomers";
import { useOrderCounts, useOrders } from "../../../hooks/useOrders";

import type {
  OrderStatusCounts,
  OrderFilters as OrderFiltersType,
  OrderStatus,
  PaymentStatus,
} from "../../../types";

import { Button } from "../../../components/ui";
import { getApiErrorMessage } from "../../../lib/getApiErrorMessage";

import { OrdersList } from "../components/OrdersList";

/* ============================================================
 * PESTAÑAS
 * ============================================================ */

type Tab = "active" | OrderStatus | "all" | "tax";

const TABS: Array<{ value: Tab; label: string; count: keyof OrderStatusCounts; tone?: "amber" }> = [
  { value: "active", label: "En curso", count: "ACTIVE" },
  { value: "PENDING", label: "Pendientes", count: "PENDING" },
  { value: "IN_PROGRESS", label: "En producción", count: "IN_PROGRESS" },
  { value: "READY", label: "Listos", count: "READY" },
  { value: "QUOTE", label: "Cotizaciones", count: "QUOTE" },
  { value: "DELIVERED", label: "Entregados", count: "DELIVERED" },
  { value: "CANCELLED", label: "Cancelados", count: "CANCELLED" },
  { value: "all", label: "Todos", count: "ALL" },
  { value: "tax", label: "Docs. por emitir", count: "TAX_PENDING", tone: "amber" },
];

const TAB_VALUES = new Set<string>(TABS.map((tab) => tab.value));

const PAYMENT_OPTIONS: Array<{ value: PaymentStatus | ""; label: string }> = [
  { value: "", label: "Todos" },
  { value: "UNPAID", label: "Sin pagar" },
  { value: "PARTIAL", label: "Pago parcial" },
  { value: "PAID", label: "Pagado" },
];

const DEADLINE_LABELS = {
  overdue: "Atrasados",
  today: "Vencen hoy",
  soon: "Vencen en 3 días",
} as const;

function parsePositive(value: string | null, fallback: number, max = Number.MAX_SAFE_INTEGER) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 1 ? Math.min(parsed, max) : fallback;
}

/** Pestaña activa según la URL (compatible con enlaces anteriores con ?status= y ?taxPending=). */
function tabFromParams(params: URLSearchParams): Tab {
  const tab = params.get("tab");
  if (tab && TAB_VALUES.has(tab)) return tab as Tab;
  if (params.get("taxPending") === "true") return "tax";
  const status = params.get("status");
  if (status && TAB_VALUES.has(status)) return status as Tab;
  // Con un filtro de plazo o de cliente, se muestran todos los estados relevantes.
  if (params.get("deadline") || params.get("missingDetail") || params.get("noDate")) return "active";
  if (params.get("customerId")) return "all";
  return "active";
}

function filtersFromTab(tab: Tab): Pick<OrderFiltersType, "status" | "statusGroup" | "taxPending"> {
  if (tab === "active") return { statusGroup: "active" };
  if (tab === "tax") return { taxPending: true };
  if (tab === "all") return {};
  return { status: tab };
}

/* ============================================================
 * PAGE
 * ============================================================ */

export function OrdersPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const tab = tabFromParams(searchParams);
  const search = searchParams.get("q") ?? "";
  const customerId = searchParams.get("customerId") || undefined;
  const deadline = (["overdue", "today", "soon"] as const).find((value) => value === searchParams.get("deadline"));
  const paymentStatus = (searchParams.get("paymentStatus") as PaymentStatus | null) || undefined;
  const orderedFrom = searchParams.get("orderedFrom") || undefined;
  const orderedTo = searchParams.get("orderedTo") || undefined;
  const promisedFrom = searchParams.get("promisedFrom") || undefined;
  const promisedTo = searchParams.get("promisedTo") || undefined;
  const missingDetail = searchParams.get("missingDetail") === "true";
  const noDate = searchParams.get("noDate") === "true";
  const page = parsePositive(searchParams.get("page"), 1);
  const limit = parsePositive(searchParams.get("limit"), 20, 100);

  const [searchDraft, setSearchDraft] = useState(search);
  const extraFilterCount = [paymentStatus, orderedFrom, orderedTo, promisedFrom, promisedTo].filter(Boolean).length;
  const [showMore, setShowMore] = useState(extraFilterCount > 0);

  const filters: OrderFiltersType = {
    page,
    limit,
    ...filtersFromTab(tab),
    search: search || undefined,
    customerId,
    deadline,
    missingDetail: missingDetail || undefined,
    noDate: noDate || undefined,
    paymentStatus,
    orderedFrom,
    orderedTo,
    promisedFrom,
    promisedTo,
  };

  const { data, isLoading, isFetching, isError, error } = useOrders(filters);
  const { data: counts } = useOrderCounts();
  const { data: customer } = useCustomer(customerId);

  /** Actualiza parámetros de la URL; cualquier cambio de filtro vuelve a la página 1. */
  function setParams(changes: Record<string, string | undefined>, resetPage = true) {
    const next = new URLSearchParams(searchParams);
    // Formato anterior de enlaces: se reemplaza por ?tab=
    next.delete("status");
    next.delete("taxPending");
    next.delete("orderNumber");
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    if (tab !== "active" && !("tab" in changes)) next.set("tab", tab);
    if (resetPage) next.delete("page");
    setSearchParams(next, { replace: true });
  }

  // Búsqueda con pausa: no consulta en cada tecla.
  useEffect(() => {
    if (searchDraft === search) return;
    const timer = window.setTimeout(() => setParams({ q: searchDraft.trim() || undefined }), 350);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchDraft]);

  function selectTab(value: Tab) {
    setParams({ tab: value === "active" ? undefined : value });
  }

  function clearAll() {
    setSearchDraft("");
    setSearchParams(tab === "active" ? {} : { tab }, { replace: true });
  }

  const orders = data?.data ?? [];
  const hasFilters = Boolean(search || customerId || deadline || missingDetail || noDate || extraFilterCount > 0);
  const attention = [
    { key: "missingDetail", active: missingDetail, count: counts?.MISSING_DETAIL ?? 0, label: (n: number) => `${n} sin detalle`, hint: "esperan sus cantidades" },
    { key: "noDate", active: noDate, count: counts?.NO_DATE ?? 0, label: (n: number) => `${n} sin fecha de entrega`, hint: "" },
  ].filter((item) => item.count > 0 && !item.active);

  return (
    <div className="space-y-4">
      {/* Encabezado */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Pedidos</h1>
          <p className="mt-0.5 hidden text-sm text-slate-500 sm:block">
            Lo más urgente primero: ordenados por fecha de entrega.
          </p>
        </div>
        {/* En celular se usa el botón central "Nuevo" de la barra inferior. */}
        <div className="hidden lg:block">
          <Button
            type="button"
            onClick={() => navigate("/orders/new")}
            className="rounded-lg bg-indigo-600 px-4 py-2.5 font-medium text-white transition hover:bg-indigo-700"
          >
            + Nuevo pedido
          </Button>
        </div>
      </div>

      {/* Buscador */}
      <div className="flex gap-2">
        <label className="relative flex-1">
          <span className="sr-only">Buscar pedidos</span>
          <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={searchDraft}
            onChange={(event) => setSearchDraft(event.target.value)}
            placeholder="N° de pedido o cliente"
            className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-10 pr-3 text-base outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 sm:text-sm"
          />
        </label>
        <button
          type="button"
          onClick={() => setShowMore((open) => !open)}
          aria-expanded={showMore}
          className={`relative flex shrink-0 items-center gap-2 rounded-xl border px-3 text-sm font-medium transition ${
            showMore || extraFilterCount > 0
              ? "border-indigo-300 bg-indigo-50 text-indigo-700"
              : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          <SlidersHorizontal size={18} aria-hidden="true" />
          <span className="hidden sm:inline">Más filtros</span>
          {extraFilterCount > 0 && (
            <span className="rounded-full bg-indigo-600 px-1.5 text-xs font-semibold text-white">{extraFilterCount}</span>
          )}
        </button>
      </div>

      {/* Pestañas por estado */}
      <div
        role="tablist"
        aria-label="Estado de los pedidos"
        className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden"
      >
        {TABS.map((option) => {
          const active = tab === option.value;
          const count = counts?.[option.count];
          if (option.value === "tax" && !count && !active) return null;
          if (option.value === "CANCELLED" && !count && !active) return null;

          return (
            <button
              key={option.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => selectTab(option.value)}
              className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition ${
                active
                  ? option.tone === "amber"
                    ? "bg-amber-600 text-white"
                    : "bg-slate-900 text-white"
                  : option.tone === "amber"
                    ? "bg-white text-amber-800 ring-1 ring-amber-200 hover:bg-amber-50"
                    : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
              }`}
            >
              {option.label}
              {count !== undefined && (
                <span className={`rounded-full px-1.5 text-xs ${active ? "bg-white/20" : "bg-slate-100 text-slate-600"}`}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Filtros secundarios */}
      {showMore && (
        <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:grid-cols-5 sm:p-4">
          <label className="col-span-2 text-xs font-medium text-slate-600 sm:col-span-1">
            Pago
            <select
              value={paymentStatus ?? ""}
              onChange={(event) => setParams({ paymentStatus: event.target.value || undefined })}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm"
            >
              {PAYMENT_OPTIONS.map((option) => (
                <option key={option.label} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>
          {([
            ["orderedFrom", "Pedido desde", orderedFrom],
            ["orderedTo", "Pedido hasta", orderedTo],
            ["promisedFrom", "Entrega desde", promisedFrom],
            ["promisedTo", "Entrega hasta", promisedTo],
          ] as const).map(([key, label, value]) => (
            <label key={key} className="text-xs font-medium text-slate-600">
              {label}
              <input
                type="date"
                value={value ?? ""}
                onChange={(event) => setParams({ [key]: event.target.value || undefined })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-base sm:text-sm"
              />
            </label>
          ))}
        </div>
      )}

      {/* Pendientes de completar: pedidos sin cantidades o sin fecha */}
      {tab === "active" && attention.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {attention.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setParams({ [item.key]: "true" })}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900 hover:bg-amber-100"
            >
              <AlertTriangle size={15} aria-hidden="true" />
              {item.label(item.count)}
              {item.hint && <span className="hidden font-normal text-amber-800 sm:inline">· {item.hint}</span>}
            </button>
          ))}
        </div>
      )}

      {/* Filtros activos */}
      {(customerId || deadline || hasFilters) && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {customerId && (
            <Chip label={`Cliente: ${customer?.name ?? "…"}`} onRemove={() => setParams({ customerId: undefined })} />
          )}
          {deadline && <Chip label={DEADLINE_LABELS[deadline]} tone="amber" onRemove={() => setParams({ deadline: undefined })} />}
          {missingDetail && <Chip label="Sin detalle" tone="amber" onRemove={() => setParams({ missingDetail: undefined })} />}
          {noDate && <Chip label="Sin fecha de entrega" tone="amber" onRemove={() => setParams({ noDate: undefined })} />}
          {search && <Chip label={`“${search}”`} onRemove={() => { setSearchDraft(""); setParams({ q: undefined }); }} />}
          {hasFilters && (
            <button type="button" onClick={clearAll} className="px-1 font-medium text-indigo-600 hover:text-indigo-800">
              Limpiar todo
            </button>
          )}
        </div>
      )}

      {tab === "tax" && (
        <Link
          to="/billing"
          className="mb-3 flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 hover:bg-amber-100"
        >
          <ReceiptText size={20} className="shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <strong className="block">Facturar varios pedidos juntos</strong>
            Agrupa por cliente y copia los datos al SII en un paso.
          </span>
          <ChevronRight size={18} className="shrink-0" aria-hidden="true" />
        </Link>
      )}

      {/* Resultados */}
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-20 animate-pulse rounded-xl bg-white" />
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">{getApiErrorMessage(error)}</div>
      ) : orders.length === 0 ? (
        <div className="rounded-xl bg-white p-10 text-center shadow-sm">
          <h3 className="font-semibold text-slate-900">
            {hasFilters ? "No encontramos pedidos con esos filtros" : tab === "active" ? "No hay pedidos en curso" : "No hay pedidos aquí"}
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            {hasFilters ? "Prueba con otra búsqueda o limpia los filtros." : "Crea un pedido con el botón Nuevo."}
          </p>
          {hasFilters && (
            <button type="button" onClick={clearAll} className="mt-4 text-sm font-semibold text-indigo-600">
              Limpiar filtros
            </button>
          )}
        </div>
      ) : data ? (
        <OrdersList
          data={data}
          isFetching={isFetching}
          onPageChange={(next) => setParams({ page: next > 1 ? String(next) : undefined }, false)}
          onLimitChange={(next) => setParams({ limit: next !== 20 ? String(next) : undefined })}
        />
      ) : null}
    </div>
  );
}

function Chip({ label, onRemove, tone }: { label: string; onRemove: () => void; tone?: "amber" }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full py-1 pl-3 pr-1 font-medium ${
        tone === "amber" ? "bg-amber-100 text-amber-900" : "bg-slate-100 text-slate-700"
      }`}
    >
      {label}
      <button type="button" onClick={onRemove} aria-label={`Quitar filtro ${label}`} className="rounded-full p-1 hover:bg-black/10">
        <X size={14} aria-hidden="true" />
      </button>
    </span>
  );
}
