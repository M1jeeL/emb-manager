import { useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, ExternalLink, X } from "lucide-react";

import { useBillingSelection, useIssueTaxDocument } from "../../../hooks/useBilling";
import type { BillableDocumentType, BillingCustomer } from "../../../types";
import { ErrorState, LoadingState, useToast } from "../../../components/ui";
import { getApiErrorMessage } from "../../../lib/getApiErrorMessage";
import { formatRut } from "../../../lib/utils";
import {
  LINE_MODES,
  buildDocumentLines,
  currentOrdersTotal,
  documentTotals,
  documentTypeFor,
  formatCLP,
  orderSummary,
  plainNumber,
  todayInChile,
  type LineMode,
} from "../../../lib/billingLines";

import { CopyButton, CopyField } from "../components/CopyButton";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MODE_KEY = "emb-manager:billing-line-mode";

/** Formularios de emisión gratuitos del SII. */
const SII_LINKS: Record<BillableDocumentType, { url: string; label: string }> = {
  FACTURA: {
    url: "https://www1.sii.cl/cgi-bin/Portal001/mipeLaunchPage.cgi?OPCION=33&TIPO=4",
    label: "Abrir factura electrónica en el SII",
  },
  BOLETA: {
    url: "https://eboleta.sii.cl/",
    label: "Abrir boleta electrónica en el SII",
  },
};

function readMode(): LineMode {
  try {
    const stored = window.localStorage.getItem(MODE_KEY);
    if (stored === "order" || stored === "detail" || stored === "single") return stored;
  } catch {
    // Sin almacenamiento disponible: se usa el modo por defecto.
  }
  return "order";
}

function saveMode(mode: LineMode) {
  try {
    window.localStorage.setItem(MODE_KEY, mode);
  } catch {
    // Ignorado: solo es una preferencia.
  }
}

function splitRut(taxId: string) {
  const clean = taxId.replace(/[^0-9kK]/g, "").toUpperCase();
  return { body: clean.slice(0, -1), dv: clean.slice(-1) };
}

/**
 * Ficha para emitir una boleta/factura en el SII con uno o varios pedidos:
 * datos del receptor, detalle y totales con botones de copiar, y registro
 * del folio que marca todos los pedidos de una vez.
 */
export function BillingIssuePage() {
  const toast = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();

  const orderIds = (params.get("orderIds") ?? "")
    .split(",")
    .filter((id) => UUID.test(id))
    .slice(0, 60);

  const { data, isLoading, isError, error, refetch } = useBillingSelection(orderIds);
  const issue = useIssueTaxDocument();

  const [chosenType, setChosenType] = useState<BillableDocumentType | null>(null);
  const [mode, setMode] = useState<LineMode>(readMode);
  const [folio, setFolio] = useState("");
  const [issuedAt, setIssuedAt] = useState(todayInChile);

  if (orderIds.length === 0) {
    return (
      <ErrorState
        title="No hay pedidos seleccionados"
        description="Vuelve a Facturación y elige los pedidos del cliente."
        action={() => navigate("/billing")}
        actionLabel="Ir a Facturación"
      />
    );
  }

  if (isLoading && !data) return <LoadingState message="Preparando el documento..." />;
  if (isError || !data) {
    return <ErrorState description={getApiErrorMessage(error)} action={() => refetch()} />;
  }

  const { customer } = data;
  const orders = data.orders.filter((order) => orderIds.includes(order.id));
  const alreadyIssued = orders.filter((order) => order.taxDocumentIssuedAt);
  const withoutDetail = orders.filter((order) => order.items.length === 0);
  const hasTaxId = Boolean(customer.taxId);

  const type = chosenType ?? documentTypeFor(orders, hasTaxId);
  const totals = documentTotals(orders, type);
  const previousTotal = currentOrdersTotal(orders);
  const { lines, globalDiscount } = buildDocumentLines(orders, mode);
  const typeLabel = type === "FACTURA" ? "factura" : "boleta";
  const priceLabel = type === "FACTURA" ? "Precio neto" : "Precio (IVA incl.)";

  const blocked =
    alreadyIssued.length > 0 || withoutDetail.length > 0 || (type === "FACTURA" && !hasTaxId) || orders.length === 0;

  function removeOrder(id: string) {
    const next = new URLSearchParams(params);
    next.set("orderIds", orderIds.filter((value) => value !== id).join(","));
    setParams(next, { replace: true });
  }

  function changeMode(next: LineMode) {
    setMode(next);
    saveMode(next);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (blocked || !folio.trim()) return;

    try {
      const result = await issue.mutateAsync({
        orderIds: orders.map((order) => order.id),
        type,
        number: folio.trim(),
        issuedAt,
      });
      toast.success(
        `${type === "FACTURA" ? "Factura" : "Boleta"} N° ${result.number} registrada`,
        `${result.orderNumbers.map((n) => `#${n}`).join(", ")} · ${formatCLP(result.total)}`,
      );
      navigate("/billing", { replace: true });
    } catch (issueError) {
      toast.error("No se pudo registrar", getApiErrorMessage(issueError));
    }
  }

  return (
    <div className="mx-auto max-w-5xl pb-8">
      <Link
        to="/billing"
        className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        Facturación
      </Link>

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Preparar {typeLabel}</h1>
          <p className="text-sm text-slate-500">
            {customer.companyName || customer.name} · {orders.length} {orders.length === 1 ? "pedido" : "pedidos"}
          </p>
        </div>

        <div className="flex gap-1 rounded-xl bg-slate-100 p-1" role="radiogroup" aria-label="Tipo de documento">
          {(["FACTURA", "BOLETA"] as const).map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={type === option}
              onClick={() => setChosenType(option)}
              className={`flex-1 rounded-lg px-4 py-2 text-sm font-semibold transition sm:flex-none ${
                type === option ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              {option === "FACTURA" ? "Factura" : "Boleta"}
            </button>
          ))}
        </div>
      </div>

      <Warnings
        customer={customer}
        type={type}
        alreadyIssued={alreadyIssued.map((order) => order.orderNumber)}
        withoutDetail={withoutDetail.map((order) => ({ id: order.id, orderNumber: order.orderNumber }))}
      />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          {/* 1. RECEPTOR */}
          <Section step={1} title="Receptor">
            {type === "FACTURA" ? (
              <div className="divide-y divide-slate-100">
                {customer.taxId && (
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
                    <CopyField
                      label="RUT"
                      value={formatRut(customer.taxId)}
                      copyValue={`${splitRut(customer.taxId).body}-${splitRut(customer.taxId).dv}`}
                    />
                    <div className="flex items-center gap-2 py-2">
                      <span className="text-xs text-slate-400">Sin DV</span>
                      <CopyButton value={splitRut(customer.taxId).body} label="RUT sin dígito verificador" />
                      <span className="text-xs text-slate-400">DV</span>
                      <CopyButton value={splitRut(customer.taxId).dv} label="dígito verificador" />
                    </div>
                  </div>
                )}
                <CopyField label="Razón social" value={customer.companyName || customer.name} />
                <CopyField label="Giro" value={customer.businessActivity} missing="Sin giro registrado" />
                <CopyField label="Dirección" value={customer.address} missing="Sin dirección registrada" />
                <CopyField label="Comuna / ciudad" value={customer.city} missing="Sin comuna registrada" />
                {customer.email && <CopyField label="Correo" value={customer.email} />}
              </div>
            ) : (
              <p className="text-sm text-slate-600">
                La boleta no requiere datos del receptor. Cliente: <strong>{customer.companyName || customer.name}</strong>.
              </p>
            )}
          </Section>

          {/* 2. DETALLE */}
          <Section step={2} title="Detalle">
            <div className="mb-3 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1" role="radiogroup" aria-label="Forma del detalle">
              {LINE_MODES.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={mode === option.value}
                  title={option.hint}
                  onClick={() => changeMode(option.value)}
                  className={`rounded-lg px-2 py-2 text-xs font-semibold transition sm:text-sm ${
                    mode === option.value ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <ol className="space-y-2">
              {lines.map((line, index) => (
                <li key={line.key} className="rounded-xl border border-slate-200 p-3">
                  <div className="flex items-start gap-2">
                    <span className="mt-1 text-xs font-semibold text-slate-400">{index + 1}.</span>
                    <p className="min-w-0 flex-1 break-words text-sm font-medium text-slate-800">{line.name}</p>
                    <CopyButton value={line.name} label={`nombre de la línea ${index + 1}`} />
                  </div>
                  <div className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-1 pl-5 text-sm sm:grid-cols-[auto_auto_minmax(0,1fr)]">
                    <div className="flex items-center gap-2">
                      <span className="text-slate-500">Cant.</span>
                      <strong className="text-slate-900">{line.quantity}</strong>
                      <CopyButton value={String(line.quantity)} label={`cantidad de la línea ${index + 1}`} />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-500">{priceLabel}</span>
                      <strong className="text-slate-900">{formatCLP(line.unitPrice)}</strong>
                      <CopyButton value={plainNumber(line.unitPrice)} label={`precio de la línea ${index + 1}`} />
                    </div>
                    <p className="col-span-2 text-right text-slate-500 sm:col-span-1">= {formatCLP(line.amount)}</p>
                  </div>
                </li>
              ))}
            </ol>

            {globalDiscount > 0 && (
              <div className="mt-2 flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2 text-sm">
                <span className="text-slate-600">Descuento global (monto)</span>
                <span className="flex items-center gap-2">
                  <strong className="text-slate-900">{formatCLP(globalDiscount)}</strong>
                  <CopyButton value={plainNumber(globalDiscount)} label="descuento global" />
                </span>
              </div>
            )}
          </Section>

          {/* Pedidos incluidos */}
          <Section title="Pedidos incluidos">
            <ul className="divide-y divide-slate-100">
              {orders.map((order) => (
                <li key={order.id} className="flex items-center gap-3 py-2">
                  <Link to={`/orders/${order.id}`} className="font-semibold text-slate-900 hover:underline">
                    #{order.orderNumber}
                  </Link>
                  <span className="min-w-0 flex-1 truncate text-sm text-slate-500">{orderSummary(order)}</span>
                  <span className="text-sm font-medium text-slate-800">{formatCLP(order.total)}</span>
                  {orders.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeOrder(order.id)}
                      aria-label={`Quitar pedido #${order.orderNumber}`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    >
                      <X size={16} aria-hidden="true" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </Section>
        </div>

        <div className="space-y-4 lg:sticky lg:top-4 lg:self-start">
          {/* 3. TOTALES */}
          <Section step={3} title="Totales">
            <div className="divide-y divide-slate-100">
              <CopyField label="Neto" value={formatCLP(totals.net)} copyValue={plainNumber(totals.net)} />
              <CopyField label="IVA 19 %" value={formatCLP(totals.tax)} copyValue={plainNumber(totals.tax)} />
              <CopyField label="Total" value={formatCLP(totals.total)} copyValue={plainNumber(totals.total)} strong />
            </div>
            {Math.round(previousTotal) !== Math.round(totals.total) && (
              <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Los pedidos suman hoy {formatCLP(previousTotal)}. Al registrar la {typeLabel} su total queda en{" "}
                {formatCLP(totals.total)}
                {Math.abs(previousTotal - totals.total) <= orders.length
                  ? " (el IVA se calcula sobre el total del documento)."
                  : "."}
              </p>
            )}
          </Section>

          {/* 4. REGISTRAR */}
          <Section step={4} title="Emitir y registrar">
            <a
              href={SII_LINKS[type].url}
              target="_blank"
              rel="noopener noreferrer"
              className="mb-4 flex items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              {SII_LINKS[type].label}
              <ExternalLink size={15} aria-hidden="true" />
            </a>

            <form onSubmit={submit} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm">
                  <span className="mb-1 block font-medium text-slate-700">Folio</span>
                  <input
                    value={folio}
                    onChange={(event) => setFolio(event.target.value.replace(/\s/g, ""))}
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={40}
                    required
                    placeholder="Ej: 1234"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-base sm:text-sm"
                  />
                </label>
                <label className="block text-sm">
                  <span className="mb-1 block font-medium text-slate-700">Fecha</span>
                  <input
                    type="date"
                    value={issuedAt}
                    max={todayInChile()}
                    onChange={(event) => setIssuedAt(event.target.value || todayInChile())}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-base sm:text-sm"
                  />
                </label>
              </div>
              <button
                type="submit"
                disabled={blocked || !folio.trim() || issue.isPending}
                className="w-full rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-40"
              >
                {issue.isPending
                  ? "Registrando..."
                  : `Registrar ${typeLabel}${folio.trim() ? ` N° ${folio.trim()}` : ""}`}
              </button>
              <p className="text-xs text-slate-500">
                Marca {orders.length === 1 ? "el pedido" : `los ${orders.length} pedidos`} como emitidos con este folio.
              </p>
            </form>
          </Section>
        </div>
      </div>
    </div>
  );
}

function Section({ step, title, children }: { step?: number; title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <h2 className="mb-3 flex items-center gap-2 font-semibold text-slate-900">
        {step && (
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
            {step}
          </span>
        )}
        {title}
      </h2>
      {children}
    </section>
  );
}

function Warnings({
  customer,
  type,
  alreadyIssued,
  withoutDetail,
}: {
  customer: BillingCustomer;
  type: BillableDocumentType;
  alreadyIssued: number[];
  withoutDetail: Array<{ id: string; orderNumber: number }>;
}) {
  const messages: ReactNode[] = [];

  if (alreadyIssued.length > 0) {
    messages.push(
      <span key="issued">
        {alreadyIssued.map((n) => `#${n}`).join(", ")} ya {alreadyIssued.length === 1 ? "tiene" : "tienen"} su documento emitido. Quítalos de la lista.
      </span>,
    );
  }

  if (withoutDetail.length > 0) {
    messages.push(
      <span key="detail">
        Falta registrar el detalle de{" "}
        {withoutDetail.map((order, index) => (
          <span key={order.id}>
            {index > 0 && ", "}
            <Link to={`/orders/${order.id}`} className="font-semibold underline">
              #{order.orderNumber}
            </Link>
          </span>
        ))}
        .
      </span>,
    );
  }

  if (type === "FACTURA" && !customer.taxId) {
    messages.push(
      <span key="rut">
        Falta el RUT del cliente para emitir factura.{" "}
        <Link to={`/customers/${customer.id}`} className="font-semibold underline">
          Completar ficha
        </Link>
      </span>,
    );
  } else if (type === "FACTURA" && (!customer.companyName || !customer.businessActivity || !customer.address)) {
    messages.push(
      <span key="data">
        Completa razón social, giro y dirección del cliente para no escribirlos cada vez.{" "}
        <Link to={`/customers/${customer.id}`} className="font-semibold underline">
          Completar ficha
        </Link>
      </span>,
    );
  }

  if (messages.length === 0) return null;

  return (
    <div className="mb-4 space-y-2">
      {messages.map((message, index) => (
        <p key={index} className="flex items-start gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          {message}
        </p>
      ))}
    </div>
  );
}
