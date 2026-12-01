import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Ellipsis, FileDown } from "lucide-react";

import { Dropdown, type DropdownItem } from "../../../components/ui/Dropdown";
import { useAuth } from "../../../auth/AuthContext";

import type { OrderDetail, OrderStatus } from "../../../types";

import { OrderPaymentBadge } from "./OrderPaymentBadge";
import { OrderStatusBadge } from "./OrderStatusBadge";

interface OrderDetailHeaderProps {
  order: OrderDetail;
  onBack: () => void;
  onEdit: () => void;
  onChangeStatus: (nextStatus: OrderStatus) => void;
  onGeneratePayment: () => void;
  onDuplicate?: () => void;
  /** Solo para dueños y administradores. */
  onDelete?: () => void;
  disabled?: boolean;
}

function formatDate(value: string | null | undefined) {
  if (!value) {
    return "Sin fecha";
  }

  return new Intl.DateTimeFormat("es-CL", {
    dateStyle: "medium",
  }).format(new Date(value));
}

const STATUS_LABELS: Record<OrderStatus, string> = {
  QUOTE: "Cotización",
  PENDING: "Pendiente",
  IN_PROGRESS: "En producción",
  READY: "Listo",
  DELIVERED: "Entregado",
  CANCELLED: "Cancelado",
};

export function OrderDetailHeader({
  order,
  onBack,
  onEdit,
  onChangeStatus,
  onGeneratePayment,
  onDuplicate,
  onDelete,
  disabled = false,
}: OrderDetailHeaderProps) {
  const { user } = useAuth();
  const canManage = user?.role === "OWNER" || user?.role === "ADMIN" || user?.role === "MANAGER";
  const promisedDate = order.promisedAt
    ? new Date(`${order.promisedAt.slice(0, 10)}T00:00:00`)
    : null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const isOverdue = Boolean(
    promisedDate &&
      promisedDate < today &&
      order.status !== "DELIVERED" &&
      order.status !== "CANCELLED",
  );
  const hasDetail = order.items.length > 0;
  const canRegisterPayment =
    (order.paymentStatus === "UNPAID" || order.paymentStatus === "PARTIAL") &&
    order.status !== "CANCELLED" &&
    order.status !== "QUOTE" &&
    Number(order.total) > 0;

  // Una sola acción principal: el siguiente paso natural del pedido.
  const primary: { label: string; onClick: () => void; disabled?: boolean; hint?: string } | null =
    order.status === "QUOTE"
      ? { label: "Aceptar cotización", onClick: () => onChangeStatus("PENDING") }
      : !hasDetail && (order.status === "PENDING" || order.status === "IN_PROGRESS")
        ? // Pedido "sin detalle": al terminar se registran las cantidades y queda listo.
          { label: "Registrar cantidades y terminar", onClick: () => onChangeStatus("READY") }
        : order.status === "PENDING"
          ? { label: "Empezar producción", onClick: () => onChangeStatus("IN_PROGRESS") }
          : order.status === "IN_PROGRESS"
            ? { label: "Marcar como listo", onClick: () => onChangeStatus("READY") }
            : order.status === "READY"
              ? {
                  label: hasDetail ? "Entregar y cobrar" : "Registrar cantidades y entregar",
                  onClick: () => onChangeStatus("DELIVERED"),
                }
              : null;

  const secondaryActions: DropdownItem[] = [
    { label: "Editar datos del pedido", onClick: onEdit, disabled },
    ...(onDuplicate && order.status !== "QUOTE"
      ? [{ label: "Repetir como nueva cotización", onClick: onDuplicate, disabled }]
      : []),
    ...(order.status === "QUOTE"
      ? [{ label: "Rechazar cotización", onClick: () => onChangeStatus("CANCELLED"), danger: true, disabled }]
      : []),
    ...((order.status === "PENDING" || order.status === "IN_PROGRESS") && Number(order.paidAmount) === 0
      ? [{ label: "Cancelar pedido", onClick: () => onChangeStatus("CANCELLED"), danger: true, disabled }]
      : []),
    ...(onDelete && order._count.payments === 0
      ? [{ label: "Eliminar definitivamente", onClick: onDelete, danger: true, disabled }]
      : []),
  ];

  const statusLabel = useMemo(
    () => STATUS_LABELS[order.status] ?? order.status,
    [order.status],
  );

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 transition hover:text-slate-900"
      >
        <span aria-hidden="true">←</span>
        Volver a pedidos
      </button>

      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium text-slate-500">
              Pedido #{order.orderNumber}
            </span>

            <OrderStatusBadge status={order.status} />
            <OrderPaymentBadge status={order.paymentStatus} />
            {isOverdue && <span className="rounded-full bg-red-100 px-2.5 py-1 text-xs font-semibold text-red-700">Entrega atrasada</span>}
          </div>

          <h1 className="mt-2 truncate text-2xl font-bold tracking-tight text-slate-950">
            <Link
              to={`/customers/${order.customer.id}`}
              className="hover:text-indigo-700 hover:underline"
              title="Ver ficha del cliente"
            >
              {order.customer.name}
            </Link>
          </h1>

          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-500">
            <span>Creado {formatDate(order.orderedAt)}</span>

            {order.promisedAt && (
              <span>
                Entrega comprometida:{" "}
                <strong className="font-medium text-slate-700">
                  {formatDate(order.promisedAt)}
                </strong>
              </span>
            )}

            {order.deliveredAt && (
              <span>
                Entregado:{" "}
                <strong className="font-medium text-slate-700">
                  {formatDate(order.deliveredAt)}
                </strong>
              </span>
            )}
          </div>

          <p className="mt-2 hidden text-xs text-slate-400 sm:block">
            Estado actual: {statusLabel}
          </p>
        </div>

        {canManage ? (
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:items-end">
            {primary && (
              <button
                type="button"
                onClick={primary.onClick}
                disabled={disabled || primary.disabled}
                title={primary.hint}
                className="w-full rounded-lg bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:py-2.5"
              >
                {primary.label}
              </button>
            )}
            {primary?.hint && primary.disabled && (
              <p className="text-xs text-amber-700 sm:text-right">{primary.hint}</p>
            )}

            <div className="flex gap-2">
              {canRegisterPayment && (
                <button
                  type="button"
                  onClick={onGeneratePayment}
                  disabled={disabled}
                  className="flex-1 whitespace-nowrap rounded-lg border border-emerald-300 bg-white px-3 py-2.5 text-sm font-medium text-emerald-700 transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none sm:px-4"
                >
                  <span className="sm:hidden">Pago</span>
                  <span className="hidden sm:inline">Registrar pago</span>
                </button>
              )}

              <Link
                to={`/orders/${order.id}/document`}
                className="flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 sm:flex-none sm:px-4"
              >
                <FileDown size={16} aria-hidden="true" />
                <span className="sm:hidden">PDF</span>
                <span className="hidden sm:inline">
                  {order.status === "QUOTE" ? "Cotización PDF" : "Nota PDF"}
                </span>
              </Link>

              <Dropdown
                trigger={
                  <span className="flex h-full items-center rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-slate-700 transition hover:bg-slate-50" aria-label="Más acciones" title="Más acciones">
                    <Ellipsis size={18} aria-hidden="true" />
                  </span>
                }
                items={secondaryActions}
              />
            </div>
          </div>
        ) : <p className="self-center text-xs text-slate-500">Consulta el estado con un usuario administrador para gestionar esta orden.</p>}
      </div>
    </div>
  );
}
