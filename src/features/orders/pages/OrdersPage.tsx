import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { useCustomer } from "../../../hooks/useCustomers";
import { useOrders } from "../../../hooks/useOrders";

import type {
  Customer,
  OrderFilters as OrderFiltersType,
} from "../../../types";

import { Button } from "../../../components/ui";
import { getApiErrorMessage } from "../../../lib/getApiErrorMessage";

import { OrderFilters } from "../components/OrderFilters";
import { OrdersList } from "../components/OrdersList";

function parsePage(value: string | null) {
  if (!value) {
    return 1;
  }

  const parsed = Number(value);

  return Number.isInteger(parsed) && parsed >= 1 ? parsed : 1;
}

function parseLimit(value: string | null) {
  if (!value) {
    return 20;
  }

  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed < 1) {
    return 20;
  }

  return Math.min(parsed, 100);
}

function parseOrderNumber(value: string | null) {
  if (!value) {
    return undefined;
  }

  const parsed = Number(value);

  return Number.isInteger(parsed) && parsed >= 1 ? parsed : undefined;
}

const QUICK_STATUSES: Array<{ label: string; value: OrderFiltersType["status"] }> = [
  { label: "Todos", value: undefined },
  { label: "Cotizaciones", value: "QUOTE" },
  { label: "Pendientes", value: "PENDING" },
  { label: "En producción", value: "IN_PROGRESS" },
  { label: "Listos", value: "READY" },
  { label: "Entregados", value: "DELIVERED" },
];

export function OrdersPage() {
  const navigate = useNavigate();

  const [searchParams, setSearchParams] = useSearchParams();

  const initialFilters: OrderFiltersType = {
    page: parsePage(searchParams.get("page")),
    limit: parseLimit(searchParams.get("limit")),

    orderNumber: parseOrderNumber(searchParams.get("orderNumber")),

    customerId: searchParams.get("customerId") || undefined,

    status:
      (searchParams.get("status") as OrderFiltersType["status"]) || undefined,

    paymentStatus:
      (searchParams.get(
        "paymentStatus",
      ) as OrderFiltersType["paymentStatus"]) || undefined,

    orderedFrom: searchParams.get("orderedFrom") || undefined,
    orderedTo: searchParams.get("orderedTo") || undefined,

    promisedFrom: searchParams.get("promisedFrom") || undefined,
    promisedTo: searchParams.get("promisedTo") || undefined,

    taxPending: searchParams.get("taxPending") === "true" || undefined,

    deadline: (["overdue", "today", "soon"] as const).find(
      (value) => value === searchParams.get("deadline"),
    ),
  };
  const [filters, setFilters] = useState<OrderFiltersType>(initialFilters);

  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(
    null,
  );
  const { data: customerFromFilter } = useCustomer(filters.customerId);
  const customerForFilter = filters.customerId
    ? (customerFromFilter ?? selectedCustomer)
    : null;

  const { data, isLoading, isFetching, isError, error } = useOrders(filters);

  function updateUrl(nextFilters: OrderFiltersType) {
    const params = new URLSearchParams();

    if (nextFilters.orderNumber) {
      params.set("orderNumber", String(nextFilters.orderNumber));
    }

    if (nextFilters.customerId) {
      params.set("customerId", nextFilters.customerId);
    }

    if (nextFilters.status) {
      params.set("status", nextFilters.status);
    }

    if (nextFilters.paymentStatus) {
      params.set("paymentStatus", nextFilters.paymentStatus);
    }

    if (nextFilters.orderedFrom) {
      params.set("orderedFrom", nextFilters.orderedFrom);
    }

    if (nextFilters.orderedTo) {
      params.set("orderedTo", nextFilters.orderedTo);
    }

    if (nextFilters.promisedFrom) {
      params.set("promisedFrom", nextFilters.promisedFrom);
    }

    if (nextFilters.promisedTo) {
      params.set("promisedTo", nextFilters.promisedTo);
    }

    if (nextFilters.taxPending) {
      params.set("taxPending", "true");
    }

    if (nextFilters.deadline) {
      params.set("deadline", nextFilters.deadline);
    }

    if (nextFilters.page && nextFilters.page > 1) {
      params.set("page", String(nextFilters.page));
    }

    if (nextFilters.limit && nextFilters.limit !== 20) {
      params.set("limit", String(nextFilters.limit));
    }

    setSearchParams(params);
  }

  function handleFiltersChange(nextFilters: OrderFiltersType) {
    if (nextFilters.customerId !== filters.customerId) {
      setSelectedCustomer(null);
    }

    setFilters(nextFilters);
    updateUrl(nextFilters);
  }

  function handleCustomerChange(customer: Customer | null) {
    setSelectedCustomer(customer);
  }

  function handlePageChange(page: number) {
    const safePage = Number.isInteger(page) && page >= 1 ? page : 1;

    handleFiltersChange({
      ...filters,
      page: safePage,
    });
  }

  function handleLimitChange(limit: number) {
    const safeLimit =
      Number.isInteger(limit) && limit >= 1 ? Math.min(limit, 100) : 20;

    handleFiltersChange({
      ...filters,
      page: 1,
      limit: safeLimit,
    });
  }

  const orders = data?.data ?? [];

  const hasActiveFilters =
    Boolean(filters.orderNumber) ||
    Boolean(filters.customerId) ||
    Boolean(filters.status) ||
    Boolean(filters.paymentStatus) ||
    Boolean(filters.orderedFrom) ||
    Boolean(filters.orderedTo) ||
    Boolean(filters.promisedFrom) ||
    Boolean(filters.promisedTo) ||
    Boolean(filters.taxPending) ||
    Boolean(filters.deadline);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Pedidos</h1>

          <p className="mt-1 text-sm text-slate-500">
            Gestiona tus pedidos, estados y pagos.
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

      {filters.deadline && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <span>
            Mostrando pedidos{" "}
            <strong>
              {filters.deadline === "overdue"
                ? "atrasados"
                : filters.deadline === "today"
                  ? "que vencen hoy"
                  : "que vencen en los próximos 3 días"}
            </strong>
          </span>
          <button
            type="button"
            onClick={() => handleFiltersChange({ ...filters, deadline: undefined, page: 1 })}
            className="shrink-0 font-semibold underline"
          >
            Quitar
          </button>
        </div>
      )}

      {/* Accesos rápidos por estado */}
      <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden" role="group" aria-label="Filtrar por estado">
        {QUICK_STATUSES.map((option) => {
          const active = !filters.taxPending && filters.status === option.value;

          return (
            <button
              key={option.label}
              type="button"
              aria-pressed={active}
              onClick={() => handleFiltersChange({ ...filters, status: option.value, taxPending: undefined, page: 1 })}
              className={`shrink-0 rounded-full px-3.5 py-2 text-sm font-medium transition ${
                active
                  ? "bg-slate-900 text-white"
                  : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
              }`}
            >
              {option.label}
            </button>
          );
        })}
        <button
          type="button"
          aria-pressed={Boolean(filters.taxPending)}
          onClick={() => handleFiltersChange({ ...filters, status: undefined, taxPending: filters.taxPending ? undefined : true, page: 1 })}
          className={`shrink-0 rounded-full px-3.5 py-2 text-sm font-medium transition ${
            filters.taxPending
              ? "bg-amber-600 text-white"
              : "bg-white text-amber-800 ring-1 ring-amber-200 hover:bg-amber-50"
          }`}
        >
          Documentos por emitir
        </button>
      </div>

      {/* Filtros */}
      <OrderFilters
        filters={filters}
        selectedCustomer={customerForFilter}
        onChange={handleFiltersChange}
        onCustomerChange={handleCustomerChange}
      />

      {/* Resultados */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-12 text-center shadow-xs">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
          <span className="mt-3 text-sm text-slate-500 font-medium">
            Cargando pedidos...
          </span>
        </div>
      ) : isError ? (
        <div className="rounded-xl bg-white p-6 shadow-sm">
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
            {getApiErrorMessage(error)}
          </div>
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-xl bg-white p-12 text-center shadow-sm">
          <h3 className="font-semibold text-slate-900">
            {hasActiveFilters
              ? "No encontramos pedidos"
              : "Aún no tienes pedidos"}
          </h3>

          <p className="mt-1 text-sm text-slate-500">
            {hasActiveFilters
              ? "Prueba cambiando los filtros utilizados."
              : "Crea tu primer pedido para comenzar a gestionar tu producción."}
          </p>

          {!hasActiveFilters && (
            <div className="mt-5">
              <Button
                type="button"
                onClick={() => navigate("/orders/new")}
                className="rounded-lg bg-indigo-600 px-4 py-2.5 font-medium text-white transition hover:bg-indigo-700"
              >
                + Crear pedido
              </Button>
            </div>
          )}
        </div>
      ) : data ? (
        <OrdersList
          data={data}
          isFetching={isFetching}
          onPageChange={handlePageChange}
          onLimitChange={handleLimitChange}
        />
      ) : null}
    </div>
  );
}
