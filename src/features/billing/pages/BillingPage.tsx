import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { FileCheck2, FileClock, Undo2, X } from "lucide-react";

import { useBillingDocuments, useBillingPending, useVoidTaxDocument } from "../../../hooks/useBilling";
import type { BillingDocument } from "../../../types";
import { ConfirmDialog, EmptyState, ErrorState, LoadingState, PageHeader, useToast } from "../../../components/ui";
import { getApiErrorMessage } from "../../../lib/getApiErrorMessage";
import { formatCLP } from "../../../lib/billingLines";
import { formatRut } from "../../../lib/utils";

import { CustomerBillingCard } from "../components/CustomerBillingCard";

type View = "pending" | "issued";

/** Meses para el cierre mensual: el actual y los dos anteriores (hora de Chile). */
function recentMonths() {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago" }).format(new Date());
  const [year, month] = today.split("-").map(Number);
  return [0, 1, 2].map((back) => {
    const date = new Date(Date.UTC(year, month - 1 - back, 1));
    const value = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
    const label = new Intl.DateTimeFormat("es-CL", { month: "long", timeZone: "UTC" }).format(date);
    return { value, label: label.charAt(0).toUpperCase() + label.slice(1) };
  });
}

export function BillingPage() {
  const [params, setParams] = useSearchParams();
  const view: View = params.get("view") === "issued" ? "issued" : "pending";
  const month = params.get("month") ?? undefined;
  const customerId = params.get("customerId") ?? undefined;

  function setParam(key: string, value?: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  }

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Facturación"
        description="Junta los pedidos de cada cliente en una boleta o factura y copia los datos al SII."
      />

      <div className="mb-4 flex gap-1 rounded-xl bg-slate-100 p-1" role="tablist">
        {(
          [
            { value: "pending", label: "Por emitir", icon: FileClock },
            { value: "issued", label: "Emitidos", icon: FileCheck2 },
          ] as const
        ).map((tab) => (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={view === tab.value}
            onClick={() => setParam("view", tab.value === "pending" ? undefined : tab.value)}
            className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
              view === tab.value ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <tab.icon size={16} aria-hidden="true" />
            {tab.label}
          </button>
        ))}
      </div>

      {view === "pending" ? (
        <PendingView
          month={month}
          customerId={customerId}
          onMonthChange={(value) => setParam("month", value)}
          onClearCustomer={() => setParam("customerId")}
        />
      ) : (
        <IssuedView />
      )}
    </div>
  );
}

interface PendingViewProps {
  month?: string;
  customerId?: string;
  onMonthChange: (value?: string) => void;
  onClearCustomer: () => void;
}

function PendingView({ month, customerId, onMonthChange, onClearCustomer }: PendingViewProps) {
  const query = useBillingPending(month);
  const { isLoading, isError, error, refetch } = query;
  const data = customerId ? query.data?.filter((group) => group.customer.id === customerId) : query.data;
  const months = recentMonths();

  const total = (data ?? []).reduce((sum, group) => sum + Number(group.total), 0);
  const orders = (data ?? []).reduce((sum, group) => sum + group.orders.length, 0);

  return (
    <div className="space-y-4">
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {[{ value: undefined, label: "Todo pendiente" }, ...months].map((option) => {
          const active = month === option.value;
          return (
            <button
              key={option.label}
              type="button"
              onClick={() => onMonthChange(option.value)}
              className={`shrink-0 rounded-full border px-3.5 py-2 text-sm font-medium transition ${
                active
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
              }`}
            >
              {option.value ? `Cierre ${option.label.toLowerCase()}` : option.label}
            </button>
          );
        })}
      </div>

      {customerId && (
        <button
          type="button"
          onClick={onClearCustomer}
          className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1.5 text-sm font-medium text-white"
        >
          Solo {data?.[0]?.customer.companyName || data?.[0]?.customer.name || "este cliente"}
          <X size={14} aria-hidden="true" />
          <span className="sr-only">Mostrar todos los clientes</span>
        </button>
      )}

      {month && (
        <p className="rounded-xl bg-indigo-50 px-4 py-3 text-sm text-indigo-900">
          Cierre mensual: pedidos entregados en el mes (o ingresados, si aún no se entregan). Prepara un documento por cliente con todo lo del mes.
        </p>
      )}

      {isLoading ? (
        <LoadingState message="Cargando pedidos por facturar..." />
      ) : isError ? (
        <ErrorState description={getApiErrorMessage(error)} action={() => refetch()} />
      ) : !data || data.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white">
          <EmptyState
            icon={<FileCheck2 size={22} />}
            title="Todo al día"
            description={
              month
                ? "No hay pedidos de este mes con boleta o factura pendiente."
                : "No hay pedidos con boleta o factura pendiente de emitir."
            }
          />
        </div>
      ) : (
        <>
          <p className="text-sm text-slate-500">
            {data.length} {data.length === 1 ? "cliente" : "clientes"} · {orders} {orders === 1 ? "pedido" : "pedidos"} ·{" "}
            <strong className="text-slate-800">{formatCLP(total)}</strong> por documentar
          </p>
          {data.map((group) => (
            <CustomerBillingCard key={`${group.customer.id}-${month ?? "all"}-${group.orders.length}`} group={group} />
          ))}
        </>
      )}
    </div>
  );
}

function IssuedView() {
  const toast = useToast();
  const { data, isLoading, isError, error, refetch } = useBillingDocuments();
  const voidDocument = useVoidTaxDocument();
  const [toVoid, setToVoid] = useState<BillingDocument | null>(null);

  async function confirmVoid() {
    if (!toVoid) return;
    try {
      await voidDocument.mutateAsync(toVoid.orders.map((order) => order.id));
      toast.success("Documento deshecho", "Los pedidos volvieron a quedar por emitir.");
      setToVoid(null);
    } catch (voidError) {
      toast.error("No se pudo deshacer", getApiErrorMessage(voidError));
    }
  }

  if (isLoading) return <LoadingState message="Cargando documentos..." />;
  if (isError) return <ErrorState description={getApiErrorMessage(error)} action={() => refetch()} />;

  if (!data || data.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white">
        <EmptyState icon={<FileClock size={22} />} title="Aún no hay documentos registrados" />
      </div>
    );
  }

  return (
    <>
      <ul className="space-y-3">
        {data.map((document) => (
          <li key={document.key} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold text-slate-900">
                  {document.type === "FACTURA" ? "Factura" : "Boleta"}
                  {document.number ? ` N° ${document.number}` : " sin folio"}
                </p>
                <p className="truncate text-sm text-slate-500">
                  {document.customer.companyName || document.customer.name}
                  {document.customer.taxId ? ` · ${formatRut(document.customer.taxId)}` : ""}
                </p>
                <p className="text-xs text-slate-400">
                  {new Intl.DateTimeFormat("es-CL", { dateStyle: "medium", timeZone: "America/Santiago" }).format(
                    new Date(document.issuedAt),
                  )}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="font-bold text-slate-950">{formatCLP(document.total)}</p>
                <p className="text-xs text-slate-500">IVA {formatCLP(document.taxAmount)}</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {document.orders.map((order) => (
                <Link
                  key={order.id}
                  to={`/orders/${order.id}`}
                  className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200"
                >
                  #{order.orderNumber}
                </Link>
              ))}
              <button
                type="button"
                onClick={() => setToVoid(document)}
                className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                <Undo2 size={14} aria-hidden="true" />
                Deshacer
              </button>
            </div>
          </li>
        ))}
      </ul>

      <ConfirmDialog
        open={Boolean(toVoid)}
        onClose={() => setToVoid(null)}
        onConfirm={confirmVoid}
        loading={voidDocument.isPending}
        title="¿Deshacer el registro?"
        description={
          toVoid
            ? `Los pedidos ${toVoid.orders.map((order) => `#${order.orderNumber}`).join(", ")} volverán a quedar por emitir. Esto solo cambia la app: si el documento ya se emitió en el SII, anúlalo allá con una nota de crédito.`
            : ""
        }
        confirmLabel="Deshacer"
        danger
      />
    </>
  );
}
