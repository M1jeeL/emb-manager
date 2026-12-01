import { isTaxDocumentPending } from "../../../lib/tax";
import { useNavigate } from "react-router-dom";

import { Pagination } from "../../../components/ui/Pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../../components/ui";

import { OrderPaymentBadge } from "./OrderPaymentBadge";
import { OrderStatusBadge } from "./OrderStatusBadge";

import type { OrderListItem, OrderListResponse } from "../../../types";

interface OrdersListProps {
  data: OrderListResponse;
  isFetching?: boolean;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
}

function formatCurrency(value: string) {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(Number(value));
}

function formatDate(value: string | null) {
  if (!value) {
    return "—";
  }

  return new Intl.DateTimeFormat("es-CL", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(value));
}

function getBalance(order: OrderListItem) {
  return Math.max(0, Number(order.total) - Number(order.paidAmount));
}

export function OrdersList({
  data,
  isFetching = false,
  onPageChange,
  onLimitChange,
}: OrdersListProps) {
  const navigate = useNavigate();

  return (
    <div className="space-y-4">
      {/* 
        ===================================================================
        1. VISTA MÓVIL (< md): Formato en Tarjetas (Cards)
        ===================================================================
      */}

      {isFetching && (
        <div className="flex items-center justify-center gap-2 border-t bg-indigo-50/50 px-5 py-2 text-xs font-medium text-indigo-700">
          <span className="h-1.5 w-1.5 animate-ping rounded-full bg-indigo-600" />
          Actualizando resultados...
        </div>
      )}
      <div className="grid grid-cols-1 gap-3 md:hidden">
        {data.data.map((order) => {
          const balance = getBalance(order);

          return (
            <div
              key={order.id}
              onClick={() => navigate(`/orders/${order.id}`)}
              role="link"
              tabIndex={0}
              aria-label={`Abrir pedido ${order.orderNumber} de ${order.customer.name}`}
              onKeyDown={(event) => {
                if (event.key === "Enter") navigate(`/orders/${order.id}`);
              }}
              className="cursor-pointer rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm transition active:bg-slate-50"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-900">
                    <span className="text-slate-500">#{order.orderNumber}</span> {order.customer.name}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {[
                      order.customer.companyName,
                      order._count.items === 0
                        ? "Sin detalle"
                        : `${order._count.items} ${order._count.items === 1 ? "prenda" : "prendas"}`,
                      formatDate(order.orderedAt),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-bold text-slate-900">{formatCurrency(order.total)}</p>
                  {balance > 0 && order.status !== "QUOTE" && order.status !== "CANCELLED" && (
                    <p className="text-xs font-medium text-amber-700">Saldo {formatCurrency(String(balance))}</p>
                  )}
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <OrderStatusBadge status={order.status} />
                {order.status !== "QUOTE" && order.status !== "CANCELLED" && (
                  <OrderPaymentBadge status={order.paymentStatus} />
                )}
                <DeliveryChip order={order} />
                {isTaxDocumentPending(order) && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                    {order.taxDocumentType === "FACTURA" ? "Factura" : "Boleta"} por emitir
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* 
        ===================================================================
        2. VISTA ESCRITORIO (>= md): Tabla Clásica
        ===================================================================
      */}
      <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm md:block">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/50">
                <TableHead className="w-[110px]">Pedido</TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead>Fecha</TableHead>
                <TableHead>Entrega</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Pago</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Acción</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {data.data.map((order) => {
                const balance = getBalance(order);

                return (
                  <TableRow
                    key={order.id}
                    className="transition-colors hover:bg-slate-50/80 cursor-pointer"
                    onClick={() => navigate(`/orders/${order.id}`)}
                  >
                    <TableCell>
                      <div>
                        <p className="font-bold text-slate-900">
                          #{order.orderNumber}
                        </p>
                        {order._count.items === 0 ? (
                          <p className="mt-0.5 text-xs font-medium text-amber-700">Sin detalle</p>
                        ) : (
                          <p className="mt-0.5 text-xs text-slate-500">
                            {order._count.items}{" "}
                            {order._count.items === 1 ? "prenda" : "prendas"}
                          </p>
                        )}
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="min-w-[140px]">
                        <p className="truncate font-medium text-slate-900">
                          {order.customer.name}
                        </p>
                        {order.customer.companyName && (
                          <p className="truncate text-xs text-slate-500">
                            {order.customer.companyName}
                          </p>
                        )}
                      </div>
                    </TableCell>

                    <TableCell className="whitespace-nowrap">
                      <span className="text-sm text-slate-600">
                        {formatDate(order.orderedAt)}
                      </span>
                    </TableCell>

                    <TableCell className="whitespace-nowrap">
                      <span className="text-sm text-slate-600">
                        {formatDate(order.promisedAt)}
                      </span>
                    </TableCell>

                    <TableCell>
                      <OrderStatusBadge status={order.status} />
                    </TableCell>

                    <TableCell>
                      <div className="space-y-1">
                        <OrderPaymentBadge status={order.paymentStatus} />
                {isTaxDocumentPending(order) && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                    {order.taxDocumentType === "FACTURA" ? "Factura" : "Boleta"} por emitir
                  </span>
                )}
                        {balance > 0 && (
                          <p className="text-xs font-medium text-amber-600">
                            Saldo: {formatCurrency(String(balance))}
                          </p>
                        )}
                      </div>
                    </TableCell>

                    <TableCell className="text-right whitespace-nowrap">
                      <span className="font-bold text-slate-900">
                        {formatCurrency(order.total)}
                      </span>
                    </TableCell>

                    <TableCell className="text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation(); // Evitar doble evento si clickea el botón
                          navigate(`/orders/${order.id}`);
                        }}
                        className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 transition hover:text-indigo-800"
                      >
                        Ver detalle
                      </button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Paginador: solo cuando hay más de una página */}
      {data.meta.totalPages > 1 && (
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <Pagination
          page={data.meta.page}
          totalPages={data.meta.totalPages}
          total={data.meta.total}
          limit={data.meta.limit}
          onPageChange={onPageChange}
          onLimitChange={onLimitChange}
        />
      </div>
      )}
    </div>
  );
}

/** Fecha de entrega relativa a hoy (hora de Chile), con color según urgencia. */
function DeliveryChip({ order }: { order: { promisedAt: string | null; status: string } }) {
  if (!order.promisedAt || order.status === "DELIVERED" || order.status === "CANCELLED") {
    return null;
  }

  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago" }).format(new Date());
  const promised = order.promisedAt.slice(0, 10);
  const diff = Math.round((Date.parse(`${promised}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);

  const label =
    diff < 0
      ? `Atrasado ${Math.abs(diff)} d`
      : diff === 0
        ? "Entrega hoy"
        : diff === 1
          ? "Entrega mañana"
          : `Entrega ${new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${promised}T00:00:00Z`))}`;

  const tone =
    diff < 0
      ? "bg-red-100 text-red-800"
      : diff <= 1
        ? "bg-amber-100 text-amber-800"
        : "bg-slate-100 text-slate-700";

  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}>{label}</span>;
}
