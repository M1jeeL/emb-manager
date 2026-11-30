import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { useAuth } from "../../../auth/AuthContext";
import { useCustomerOverview, useUpdateCustomer } from "../../../hooks/useCustomers";
import { useDuplicateOrder, useOrders } from "../../../hooks/useOrders";
import { useLogoPreviewUrl } from "../../../hooks/useLogoPreview";
import { Pagination } from "../../../components/ui/Pagination";
import { useToast } from "../../../components/ui";
import { getApiErrorMessage } from "../../../lib/getApiErrorMessage";

import { CustomerForm } from "../components/CustomerForm";
import type { CustomerFormData } from "../schemas/customer.schema";

import { OrderStatusBadge } from "../../orders/components/OrderStatusBadge";
import { OrderPaymentBadge } from "../../orders/components/OrderPaymentBadge";

import type { CustomerOverview, CustomerOverviewLogo, OrderStatus } from "../../../types";

/* ============================================================
 * HELPERS
 * ============================================================ */

function formatCurrency(value: string | number | undefined) {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(Number(value ?? 0));
}

function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("es-CL", { dateStyle: "medium" }).format(new Date(value));
}

function whatsappNumber(phone: string | null) {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 9 && digits.startsWith("9")) return `56${digits}`;
  return digits.length >= 8 ? digits : null;
}

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CASH: "Efectivo",
  BANK_TRANSFER: "Transferencia",
  DEBIT_CARD: "Débito",
  CREDIT_CARD: "Crédito",
  OTHER: "Otro",
};

const STATUS_FILTERS: Array<{ value: OrderStatus | undefined; label: string }> = [
  { value: undefined, label: "Todos" },
  { value: "QUOTE", label: "Cotizaciones" },
  { value: "PENDING", label: "Pendientes" },
  { value: "IN_PROGRESS", label: "En producción" },
  { value: "READY", label: "Listos" },
  { value: "DELIVERED", label: "Entregados" },
  { value: "CANCELLED", label: "Cancelados" },
];

type Tab = "orders" | "logos" | "payments";

/* ============================================================
 * PAGE
 * ============================================================ */

export function CustomerDetailPage() {
  const { id = "" } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const canManage = user?.role === "OWNER" || user?.role === "ADMIN" || user?.role === "MANAGER";

  const { data, isLoading, isError, error } = useCustomerOverview(id);
  const updateCustomer = useUpdateCustomer();

  const [tab, setTab] = useState<Tab>("orders");
  const [isEditing, setIsEditing] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-28 animate-pulse rounded-2xl bg-white" />
        <div className="grid gap-4 sm:grid-cols-4">
          {[0, 1, 2, 3].map((key) => (
            <div key={key} className="h-24 animate-pulse rounded-xl bg-white" />
          ))}
        </div>
        <div className="h-80 animate-pulse rounded-2xl bg-white" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-red-200 bg-white p-6 text-center">
        <p className="font-semibold text-slate-900">No pudimos cargar el cliente</p>
        <p className="mt-2 text-sm text-slate-500">
          {isError ? getApiErrorMessage(error) : "El cliente no existe."}
        </p>
        <Link to="/customers" className="mt-4 inline-block text-sm font-medium text-indigo-600">
          Volver a clientes
        </Link>
      </div>
    );
  }

  const { customer, stats } = data;
  const whatsapp = whatsappNumber(customer.phone);
  const isActive = customer.status === "ACTIVE";

  async function handleUpdate(formData: CustomerFormData) {
    setFormError(null);

    try {
      await updateCustomer.mutateAsync({ id: customer.id, payload: formData });
      toast.success("Cliente actualizado", "Los datos se guardaron correctamente.");
      setIsEditing(false);
    } catch (requestError) {
      setFormError(getApiErrorMessage(requestError));
    }
  }

  return (
    <div className="space-y-6">
      <Link to="/customers" className="inline-flex text-sm font-medium text-slate-600 hover:text-slate-900">
        ← Volver a clientes
      </Link>

      {/* ----------------------------- Encabezado ----------------------------- */}
      <section className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-2xl font-bold text-slate-950">{customer.name}</h1>
            <span
              className={
                isActive
                  ? "rounded-full bg-green-100 px-2.5 py-1 text-xs font-medium text-green-700"
                  : "rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600"
              }
            >
              {isActive ? "Activo" : "Inactivo"}
            </span>
            {stats.overdueOrders > 0 && (
              <span className="rounded-full bg-red-100 px-2.5 py-1 text-xs font-semibold text-red-700">
                {stats.overdueOrders} {stats.overdueOrders === 1 ? "pedido atrasado" : "pedidos atrasados"}
              </span>
            )}
          </div>

          {customer.companyName && <p className="mt-1 text-slate-600">{customer.companyName}</p>}

          <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm text-slate-600 sm:grid-cols-2">
            {customer.taxId && <Detail label="RUT" value={customer.taxId} />}
            {customer.phone && (
              <Detail label="Teléfono" value={<a href={`tel:${customer.phone}`} className="hover:text-indigo-700">{customer.phone}</a>} />
            )}
            {customer.email && (
              <Detail label="Correo" value={<a href={`mailto:${customer.email}`} className="hover:text-indigo-700">{customer.email}</a>} />
            )}
            {(customer.address || customer.city) && (
              <Detail label="Dirección" value={[customer.address, customer.city].filter(Boolean).join(", ")} />
            )}
            <Detail label="Cliente desde" value={formatDate(stats.firstOrderAt ?? customer.createdAt)} />
          </dl>

          {customer.notes && (
            <p className="mt-3 whitespace-pre-wrap rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
              {customer.notes}
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-2 lg:max-w-sm lg:justify-end">
          {canManage && isActive && (
            <button
              type="button"
              onClick={() => navigate(`/orders/new?customerId=${customer.id}`)}
              className="w-full rounded-lg bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-700 sm:w-auto sm:py-2.5"
            >
              + Nueva cotización
            </button>
          )}
          {canManage && (
            <button
              type="button"
              onClick={() => navigate(`/logos/new?customerId=${customer.id}`)}
              className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              + Nuevo logo
            </button>
          )}
          {whatsapp && (
            <a
              href={`https://wa.me/${whatsapp}`}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg border border-emerald-300 px-4 py-2.5 text-sm font-medium text-emerald-700 hover:bg-emerald-50"
            >
              WhatsApp
            </a>
          )}
          {canManage && (
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setIsEditing(true);
              }}
              className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Editar datos
            </button>
          )}
        </div>
      </section>

      {/* ------------------------------- Métricas ------------------------------ */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Kpi
          label="Pedidos confirmados"
          value={String(stats.confirmedOrders)}
          detail={stats.lastOrder ? `Último: #${stats.lastOrder.orderNumber} · ${formatDate(stats.lastOrder.orderedAt)}` : "Sin pedidos aún"}
        />
        <Kpi
          label="Cotizaciones abiertas"
          value={String(stats.openQuotes)}
          detail={stats.quotesAmount !== undefined ? `Por ${formatCurrency(stats.quotesAmount)}` : undefined}
          onClick={stats.openQuotes > 0 ? () => setTab("orders") : undefined}
        />
        <Kpi
          label="En curso"
          value={String(stats.activeOrders)}
          detail={stats.overdueOrders > 0 ? `${stats.overdueOrders} atrasado(s)` : "Pendientes, en producción o listos"}
          tone={stats.overdueOrders > 0 ? "warning" : undefined}
        />
        {data.canSeeFinance ? (
          <Kpi
            label="Saldo por cobrar"
            value={formatCurrency(stats.balance)}
            detail={`Facturado ${formatCurrency(stats.billed)} · Pagado ${formatCurrency(stats.paid)}`}
            tone={Number(stats.balance) > 0 ? "warning" : "success"}
          />
        ) : (
          <Kpi label="Logos" value={String(data.logos.length)} />
        )}
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        {/* -------------------------------- Pestañas ------------------------------- */}
        <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex gap-1 overflow-x-auto border-b border-slate-100 px-3 pt-3" role="tablist">
            {([
              ["orders", `Pedidos (${stats.totalOrders})`],
              ["logos", `Logos (${data.logos.length})`],
              ...(data.canSeeFinance ? [["payments", "Pagos"] as const] : []),
            ] as Array<readonly [Tab, string]>).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={tab === value}
                onClick={() => setTab(value)}
                className={`whitespace-nowrap rounded-t-lg border-b-2 px-4 py-2.5 text-sm font-medium transition ${
                  tab === value
                    ? "border-indigo-600 text-indigo-700"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="p-4 sm:p-5">
            {tab === "orders" && (
              <CustomerOrders customerId={customer.id} counts={stats.ordersByStatus} canManage={canManage} />
            )}
            {tab === "logos" && <CustomerLogos logos={data.logos} customerId={customer.id} canManage={canManage} />}
            {tab === "payments" && <CustomerPayments payments={data.recentPayments} />}
          </div>
        </section>

        {/* ------------------------------ Lateral ------------------------------ */}
        <aside className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="font-semibold text-slate-900">Prendas habituales</h2>
            {data.topGarments.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">Aparecerán cuando el cliente confirme pedidos.</p>
            ) : (
              <ul className="mt-3 space-y-2 text-sm">
                {data.topGarments.map((garment) => (
                  <li key={garment.garmentId} className="flex justify-between gap-3">
                    <span className="truncate text-slate-700">{garment.name}</span>
                    <span className="shrink-0 font-medium text-slate-900">{garment.quantity} u.</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {data.canSeeFinance && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="font-semibold text-slate-900">Resumen comercial</h2>
              <dl className="mt-3 space-y-2 text-sm">
                <Row label="Total facturado" value={formatCurrency(stats.billed)} />
                <Row label="Total pagado" value={formatCurrency(stats.paid)} />
                <Row label="Ticket promedio" value={formatCurrency(stats.averageTicket)} />
                <Row label="Cotizaciones abiertas" value={formatCurrency(stats.quotesAmount)} />
              </dl>
            </section>
          )}
        </aside>
      </div>

      {isEditing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <h2 className="mb-6 text-xl font-bold text-slate-900">Editar cliente</h2>
            <CustomerForm
              customer={customer}
              loading={updateCustomer.isPending}
              serverError={formError}
              onSubmit={handleUpdate}
              onCancel={() => !updateCustomer.isPending && setIsEditing(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================
 * PEDIDOS
 * ============================================================ */

function CustomerOrders({
  customerId,
  counts,
  canManage,
}: {
  customerId: string;
  counts: CustomerOverview["stats"]["ordersByStatus"];
  canManage: boolean;
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const duplicateOrder = useDuplicateOrder();
  const [status, setStatus] = useState<OrderStatus | undefined>(undefined);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const { data, isLoading, isError, error, isFetching } = useOrders({
    customerId,
    status,
    page,
    limit,
  });

  async function repeat(orderId: string) {
    try {
      const copy = await duplicateOrder.mutateAsync(orderId);
      toast.success("Cotización creada", `Cotización #${copy.orderNumber} lista para revisar.`);
      navigate(`/orders/${copy.id}`);
    } catch (requestError) {
      toast.error("No se pudo repetir el pedido", getApiErrorMessage(requestError));
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((filter) => {
          const count = filter.value
            ? counts[filter.value]
            : Object.values(counts).reduce((sum, value) => sum + value, 0);

          if (filter.value && count === 0) return null;

          return (
            <button
              key={filter.label}
              type="button"
              onClick={() => {
                setStatus(filter.value);
                setPage(1);
              }}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                status === filter.value
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {filter.label} ({count})
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <p className="py-8 text-center text-sm text-slate-500">Cargando pedidos…</p>
      ) : isError ? (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{getApiErrorMessage(error)}</p>
      ) : !data || data.data.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 py-10 text-center text-sm text-slate-500">
          No hay pedidos en esta categoría.
        </p>
      ) : (
        <>
          <div className={`divide-y divide-slate-100 rounded-xl border border-slate-200 ${isFetching ? "opacity-70" : ""}`}>
            {data.data.map((order) => (
              <div key={order.id} className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
                <Link to={`/orders/${order.id}`} className="min-w-0 flex-1 hover:text-indigo-700">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900">#{order.orderNumber}</span>
                    <OrderStatusBadge status={order.status} />
                    {order.status !== "QUOTE" && order.status !== "CANCELLED" && (
                      <OrderPaymentBadge status={order.paymentStatus} />
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {formatDate(order.orderedAt)}
                    {order.promisedAt && ` · Entrega ${formatDate(order.promisedAt)}`}
                    {order._count.items === 0
                      ? " · Sin detalle"
                      : ` · ${order._count.items} ${order._count.items === 1 ? "prenda" : "prendas"}`}
                  </p>
                </Link>

                <div className="flex items-center gap-2">
                  <span className="mr-auto font-semibold text-slate-900 sm:mr-1">{formatCurrency(order.total)}</span>
                  {canManage && (
                    <>
                      <Link
                        to={`/orders/${order.id}/document`}
                        className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        PDF
                      </Link>
                      {order._count.items > 0 && (
                      <button
                        type="button"
                        onClick={() => repeat(order.id)}
                        disabled={duplicateOrder.isPending}
                        className="rounded-lg border border-indigo-200 px-3 py-2 text-xs font-medium text-indigo-700 hover:bg-indigo-50 disabled:opacity-50"
                      >
                        Repetir
                      </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>

          {data.meta.totalPages > 1 && (
            <Pagination
              page={data.meta.page}
              totalPages={data.meta.totalPages}
              total={data.meta.total}
              limit={data.meta.limit}
              onPageChange={setPage}
              onLimitChange={(next) => {
                setLimit(next);
                setPage(1);
              }}
            />
          )}
        </>
      )}
    </div>
  );
}

/* ============================================================
 * LOGOS
 * ============================================================ */

function CustomerLogos({
  logos,
  customerId,
  canManage,
}: {
  logos: CustomerOverviewLogo[];
  customerId: string;
  canManage: boolean;
}) {
  if (logos.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 py-10 text-center text-sm text-slate-500">
        Este cliente aún no tiene logos.
        {canManage && (
          <Link to={`/logos/new?customerId=${customerId}`} className="mt-2 block font-medium text-indigo-600">
            Crear el primer logo
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {logos.map((logo) => (
        <Link
          key={logo.id}
          to={`/logos/${logo.id}`}
          className={`group flex gap-3 rounded-xl border border-slate-200 p-3 transition hover:border-indigo-300 hover:shadow-sm ${
            logo.status === "ARCHIVED" ? "opacity-60" : ""
          }`}
        >
          <LogoThumb logo={logo} />
          <div className="min-w-0">
            <p className="truncate font-medium text-slate-900 group-hover:text-indigo-700">{logo.name}</p>
            <p className="text-sm font-semibold text-slate-700">{formatCurrency(logo.currentPrice)}</p>
            <p className="mt-0.5 text-xs text-slate-500">
              {logo.latestVersion ? `v${logo.latestVersion.version}` : "Sin versión"}
              {logo.latestVersion?.stitchCount ? ` · ${logo.latestVersion.stitchCount.toLocaleString("es-CL")} pts` : ""}
              {logo.latestVersion?.widthMm && logo.latestVersion?.heightMm
                ? ` · ${Number(logo.latestVersion.widthMm)}×${Number(logo.latestVersion.heightMm)} mm`
                : ""}
            </p>
            <p className="text-xs text-slate-400">
              {logo.timesOrdered > 0 ? `Usado en ${logo.timesOrdered} prenda(s)` : "Aún no usado"}
              {logo.status === "ARCHIVED" && " · Archivado"}
            </p>
          </div>
        </Link>
      ))}
    </div>
  );
}

function LogoThumb({ logo }: { logo: CustomerOverviewLogo }) {
  const { data: url } = useLogoPreviewUrl(
    logo.id,
    logo.latestVersion?.id,
    logo.latestVersion?.previewFileId,
  );

  return (
    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100 text-xs text-slate-400">
      {url ? <img src={url} alt="" className="h-full w-full object-contain" /> : "Sin imagen"}
    </div>
  );
}

/* ============================================================
 * PAGOS
 * ============================================================ */

function CustomerPayments({ payments }: { payments: CustomerOverview["recentPayments"] }) {
  if (payments.length === 0) {
    return <p className="py-8 text-center text-sm text-slate-500">Sin pagos registrados.</p>;
  }

  return (
    <div className="space-y-3">
      <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
        {payments.map((payment) => (
          <div key={payment.id} className="flex items-center justify-between gap-3 p-3 text-sm">
            <div>
              <p className="font-medium text-slate-900">{formatCurrency(payment.amount)}</p>
              <p className="text-xs text-slate-500">
                {formatDate(payment.paidAt)} · {PAYMENT_METHOD_LABELS[payment.method] ?? payment.method}
                {payment.reference && ` · ${payment.reference}`}
              </p>
            </div>
            <Link to={`/orders/${payment.order.id}`} className="text-xs font-medium text-indigo-600 hover:text-indigo-800">
              Pedido #{payment.order.orderNumber}
            </Link>
          </div>
        ))}
      </div>
      <p className="text-xs text-slate-400">Se muestran los 10 pagos más recientes.</p>
    </div>
  );
}

/* ============================================================
 * UI
 * ============================================================ */

function Detail({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex gap-2">
      <dt className="text-slate-400">{label}:</dt>
      <dd className="min-w-0 truncate text-slate-700">{value}</dd>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-slate-500">{label}</dt>
      <dd className="font-medium text-slate-900">{value}</dd>
    </div>
  );
}

function Kpi({
  label,
  value,
  detail,
  tone,
  onClick,
}: {
  label: string;
  value: string;
  detail?: string;
  tone?: "warning" | "success";
  onClick?: () => void;
}) {
  const toneClass =
    tone === "warning" ? "text-amber-700" : tone === "success" ? "text-emerald-700" : "text-slate-950";

  const content = (
    <>
      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500 sm:text-xs">{label}</p>
      <p className={`mt-1 truncate text-xl font-bold sm:text-2xl ${toneClass}`}>{value}</p>
      {detail && <p className="mt-1 truncate text-xs text-slate-500">{detail}</p>}
    </>
  );

  return onClick ? (
    <button type="button" onClick={onClick} className="rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm hover:border-indigo-300">
      {content}
    </button>
  ) : (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">{content}</div>
  );
}
