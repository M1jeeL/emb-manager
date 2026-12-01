import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";

import {
  useChangeOrderStatus,
  useDeleteOrder,
  useDuplicateOrder,
  orderKeys,
  useOrder,
  useUpdateOrder,
} from "../../../hooks/useOrders";
import { useAuth } from "../../../auth/AuthContext";
import { OrderItemsEditor } from "../components/OrderItemsEditor";
import { OrderTaxDocumentCard } from "../components/OrderTaxDocumentCard";
import { StartProductionSheet } from "../components/StartProductionSheet";
import { rememberAssignment, useProductionDefaults } from "../../../hooks/useProductionDefaults";

import { OrderDetailEditForm } from "../components/OrderDetailEditForm";
import { OrderDetailHeader } from "../components/OrderDetailHeader";
import { OrderDetailInfo } from "../components/OrderDetailInfo";
import { OrderDetailItems } from "../components/OrderDetailItems";
import { OrderDetailSummary } from "../components/OrderDetailSummary";
import { OrderStatusDialog } from "../components/OrderStatusDialog";
import { OrderStatusHistory } from "../components/OrderStatusHistory";
import { OrderCommercialHistory } from "../components/OrderCommercialHistory";
import { OrderProductionSection } from "../components/OrderProductionSection";

import { getApiErrorMessage } from "../../../lib/getApiErrorMessage";
import { useToast } from "../../../components/ui";
import { OrderPaymentDialog } from "../components/OrderPaymentDialog";
import { DeliverOrderDialog, type DeliverPayload } from "../components/DeliverOrderDialog";
import type { PaymentFormData } from "../../payments/schemas/payment.schema";
import { useCreatePayment } from "../../../hooks/usePayments";
import { useCreateOrderProduction } from "../../../hooks/useProduction";

export function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();

  const createPayment = useCreatePayment();
  const createOrderProduction = useCreateOrderProduction();
  const [isEditing, setIsEditing] = useState(false);
  const [isEditingItems, setIsEditingItems] = useState(false);
  const { user } = useAuth();
  const canManage =
    user?.role === "OWNER" || user?.role === "ADMIN" || user?.role === "MANAGER";
  const duplicateOrder = useDuplicateOrder();
  const deleteOrder = useDeleteOrder();
  const productionDefaults = useProductionDefaults();
  const [isStartOpen, setIsStartOpen] = useState(false);
  const canDelete = user?.role === "OWNER" || user?.role === "ADMIN";
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [isStatusDialogOpen, setIsStatusDialogOpen] = useState(false);
  const [newStatus, setNewStatus] =
    useState<NonNullable<typeof order>["status"]>("QUOTE");
  const [isPaymentDialogOpen, setIsPaymentDialogOpen] = useState(false);
  const [isDeliverOpen, setIsDeliverOpen] = useState(false);
  const [isFinishing, setIsFinishing] = useState(false);
  /** Paso que sigue después de registrar las cantidades de un pedido sin detalle. */
  const [afterItems, setAfterItems] = useState<"READY" | "DELIVERED" | null>(null);

  const {
    data: order,
    isLoading,
    isFetching,
    isError,
    error,
  } = useOrder(id ?? "");

  const updateOrder = useUpdateOrder(id ?? "");
  const changeStatus = useChangeOrderStatus(id ?? "");

  if (!id) {
    return (
      <PageError
        title="Orden inválida"
        message="No se recibió el identificador de la orden."
        onBack={() => navigate("/orders")}
      />
    );
  }

  if (isLoading) {
    return <OrderDetailSkeleton />;
  }

  if (isError || !order) {
    return (
      <PageError
        title="No pudimos cargar la orden"
        message={
          isError
            ? getApiErrorMessage(error)
            : "La orden no existe o ya no está disponible."
        }
        onBack={() => navigate("/orders")}
      />
    );
  }

  async function handleUpdateOrder(data: {
    promisedAt?: string | null;
    discount?: string;
    notes?: string | null;
  }) {
    try {
      await updateOrder.mutateAsync(data);

      setIsEditing(false);

      toast.success(
        "Pedido actualizado",
        "Los cambios fueron guardados correctamente.",
      );
    } catch (error) {
      toast.error("No se pudo actualizar", getApiErrorMessage(error));

      throw error;
    }
  }

  async function handleChangeStatus(
    status: NonNullable<typeof order>["status"],
    notes?: string,
  ) {
    if (!order) {
      toast.error(
        "No se pudo cambiar el estado",
        "La orden ya no está disponible.",
      );
      return;
    }

    try {
      if (
        status === "IN_PROGRESS" &&
        order.status === "PENDING" &&
        order._count.productionJobs === 0 &&
        order.items.length > 0
      ) {
        const result = await createOrderProduction.mutateAsync({
          orderId: order.id,
          payload: {},
        });
        setIsStatusDialogOpen(false);
        toast.success(
          "Producción iniciada",
          `Se generaron ${result.createdCount} trabajos pendientes para el pedido.`,
        );
        return;
      }

      await changeStatus.mutateAsync({
        status,
        notes,
      });

      setIsStatusDialogOpen(false);

      toast.success(
        "Estado actualizado",
        "El nuevo estado quedó registrado en el historial.",
      );
    } catch (error) {
      toast.error("No se pudo cambiar el estado", getApiErrorMessage(error));
    }
  }

  async function handleDuplicate() {
    if (!order) return;

    try {
      const copy = await duplicateOrder.mutateAsync(order.id);
      toast.success(
        "Cotización creada",
        `Se creó la cotización #${copy.orderNumber} con las mismas prendas.`,
      );
      navigate(`/orders/${copy.id}`);
    } catch (error) {
      toast.error("No se pudo repetir el pedido", getApiErrorMessage(error));
    }
  }

  /** Crea la producción del pedido ya iniciada, con máquina y bordador. */
  async function startProduction(assignment: { machineId?: string; employeeId?: string }) {
    if (!order) return;

    try {
      rememberAssignment(assignment);
      const result = await createOrderProduction.mutateAsync({
        orderId: order.id,
        payload: { ...assignment, start: true },
      });
      const machine = productionDefaults.machines.find((item) => item.id === assignment.machineId)?.label;
      const employee = productionDefaults.employees.find((item) => item.id === assignment.employeeId)?.label;
      setIsStartOpen(false);
      toast.success(
        "En producción",
        [machine, employee].filter(Boolean).join(" · ") ||
          `Se iniciaron ${result.createdCount} trabajos.`,
      );
    } catch (error) {
      toast.error("No se pudo iniciar la producción", getApiErrorMessage(error));
    }
  }

  async function handleDelete() {
    if (!order) return;

    try {
      await deleteOrder.mutateAsync(order.id);
      toast.success("Pedido eliminado", `El pedido #${order.orderNumber} se eliminó definitivamente.`);
      navigate("/orders", { replace: true });
    } catch (error) {
      toast.error("No se pudo eliminar", getApiErrorMessage(error));
    }
  }

  function openItemsEditor() {
    setIsEditingItems(true);
    document.querySelector("main")?.scrollTo({ top: 0 });
  }

  /** Entregar y, si corresponde, registrar el pago en el mismo paso. */
  async function handleDeliver({ payment, notes }: DeliverPayload) {
    if (!order) return;
    try {
      if (payment) {
        await createPayment.mutateAsync({
          orderId: order.id,
          amount: String(payment.amount),
          method: payment.method,
        });
      }
      await changeStatus.mutateAsync({ status: "DELIVERED", notes });
      // Evita que una recarga anterior (por el pago) deje el estado viejo en pantalla.
      await queryClient.invalidateQueries({ queryKey: orderKeys.detail(order.id) });
      setIsDeliverOpen(false);
      toast.success(
        `Pedido #${order.orderNumber} entregado`,
        payment
          ? `Pago de ${new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(payment.amount)} registrado.`
          : "Quedó registrado en el historial.",
      );
    } catch (error) {
      toast.error("No se pudo completar la entrega", getApiErrorMessage(error));
    }
  }

  /**
   * Pedido sin detalle terminado: con las cantidades ya guardadas, se crea
   * la producción (máquina y bordador por defecto) y queda listo.
   */
  async function finishAfterItems() {
    if (!order) return;
    setIsFinishing(true);
    try {
      if (order._count.productionJobs === 0) {
        await createOrderProduction.mutateAsync({
          orderId: order.id,
          payload: {
            machineId: productionDefaults.machineId,
            employeeId: productionDefaults.employeeId,
            start: true,
          },
        });
      }
      await changeStatus.mutateAsync({ status: "READY" });
      // La creación de producción dispara una recarga que puede llegar después.
      await queryClient.invalidateQueries({ queryKey: orderKeys.detail(order.id) });
      toast.success(`Pedido #${order.orderNumber} listo`, "Cantidades registradas y producción cerrada.");
    } catch (error) {
      toast.error("Se guardaron las cantidades, pero no se pudo marcar listo", getApiErrorMessage(error));
    } finally {
      setIsFinishing(false);
    }
  }

  const canEditItems =
    canManage &&
    !order.taxDocumentIssuedAt &&
    (order.status === "QUOTE" ||
      order.status === "PENDING" ||
      order.status === "IN_PROGRESS" ||
      order.status === "READY");

  function closeForm() {
    if (createPayment.isPending) {
      return;
    }

    setIsPaymentDialogOpen(false);
  }

  async function handleSubmit(formData: PaymentFormData) {
    try {
      await createPayment.mutateAsync({
        orderId: formData.orderId,
        amount: formData.amount,
        method: formData.method,
        paidAt: formData.paidAt,
        ...(formData.reference?.trim()
          ? {
              reference: formData.reference.trim(),
            }
          : {}),
        ...(formData.notes?.trim()
          ? {
              notes: formData.notes.trim(),
            }
          : {}),
      });

      toast.success("Pago registrado", "El pago se registró correctamente.");

      closeForm();
    } catch (error) {
      const message = getApiErrorMessage(error);

      toast.error("No se pudo registrar el pago", message);
    }
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <OrderDetailHeader
        order={order}
        onBack={() => navigate("/orders")}
        onEdit={() => {
          setIsEditingItems(false);
          setIsEditing((current) => !current);
        }}
        onDuplicate={handleDuplicate}
        onDelete={
          canDelete
            ? () => {
                setDeleteConfirmation("");
                setIsDeleteOpen(true);
              }
            : undefined
        }
        onChangeStatus={(status) => {
          // Pedido sin detalle: primero las cantidades, luego listo o entrega.
          if ((status === "READY" || status === "DELIVERED") && order.items.length === 0 && canEditItems) {
            setAfterItems(status);
            setIsEditing(false);
            openItemsEditor();
            return;
          }

          if (status === "DELIVERED") {
            setIsDeliverOpen(true);
            return;
          }

          // Empezar producción: un toque si no hay que elegir máquina/bordador.
          if (
            status === "IN_PROGRESS" &&
            order.status === "PENDING" &&
            order._count.productionJobs === 0 &&
            order.items.length > 0
          ) {
            if (!productionDefaults.needsChoice && !productionDefaults.loading) {
              void startProduction({
                machineId: productionDefaults.machineId,
                employeeId: productionDefaults.employeeId,
              });
            } else {
              setIsStartOpen(true);
            }
            return;
          }

          setNewStatus(status);
          setIsStatusDialogOpen(true);
        }}
        onGeneratePayment={() => setIsPaymentDialogOpen(true)}
        disabled={
          updateOrder.isPending ||
          changeStatus.isPending ||
          createOrderProduction.isPending ||
          duplicateOrder.isPending ||
          isFinishing
        }
      />

      {isFetching && !isLoading && (
        <div className="rounded-lg border border-blue-100 bg-blue-50 px-4 py-2.5 text-sm text-blue-700">
          Actualizando información del pedido...
        </div>
      )}

      {isEditing ? (
        <OrderDetailEditForm
          order={order}
          loading={updateOrder.isPending}
          error={
            updateOrder.isError ? getApiErrorMessage(updateOrder.error) : null
          }
          onCancel={() => setIsEditing(false)}
          onSubmit={handleUpdateOrder}
        />
      ) : isEditingItems ? (
        <OrderItemsEditor
          order={order}
          intro={
            afterItems === "READY"
              ? "Ingresa las cantidades finales. Al guardar, el pedido queda listo para entregar."
              : afterItems === "DELIVERED"
                ? "Ingresa las cantidades finales. Al guardar, pasas a la entrega y el cobro."
                : undefined
          }
          saveLabel={
            afterItems === "READY" ? "Guardar y terminar" : afterItems === "DELIVERED" ? "Guardar y entregar" : undefined
          }
          onDone={(saved) => {
            const next = afterItems;
            setAfterItems(null);
            setIsEditingItems(false);
            document.querySelector("main")?.scrollTo({ top: 0 });
            if (!saved || !next) return;
            if (next === "READY") void finishAfterItems();
            else setIsDeliverOpen(true);
          }}
        />
      ) : (
        <>
          {/* Celular: prendas y montos primero; luego producción y cliente. */}
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
            <div className="space-y-6">
              {(order.items.length > 0 || order.status !== "CANCELLED") && (
                <OrderDetailItems
                  order={order}
                  onEdit={canEditItems ? openItemsEditor : undefined}
                />
              )}

              <div className="lg:hidden">
                <OrderDetailSummary order={order} />
              </div>

              {order.items.length > 0 && <OrderProductionSection order={order} />}

              <OrderDetailInfo order={order} />
            </div>

            <div className="space-y-6">
              <div className="hidden lg:block">
                <OrderDetailSummary order={order} />
              </div>

              <OrderTaxDocumentCard order={order} canManage={canManage} />

              <OrderCommercialHistory order={order} />

              <OrderStatusHistory order={order} />
            </div>
          </div>
        </>
      )}

      {isStatusDialogOpen && (
        <OrderStatusDialog
          newStatus={newStatus}
          currentStatus={order.status}
          open={isStatusDialogOpen}
          loading={changeStatus.isPending || createOrderProduction.isPending}
          onClose={() => setIsStatusDialogOpen(false)}
          onConfirm={handleChangeStatus}
        />
      )}

      {isStartOpen && (
        <StartProductionSheet
          orderNumber={order.orderNumber}
          units={order.items.reduce((sum, item) => sum + item.quantity, 0)}
          defaults={productionDefaults}
          loading={createOrderProduction.isPending}
          onClose={() => setIsStartOpen(false)}
          onStart={startProduction}
        />
      )}

      {isDeleteOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="delete-order-title">
          <div className="w-full max-w-md rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6">
            <h2 id="delete-order-title" className="text-lg font-bold text-slate-950">
              Eliminar pedido #{order.orderNumber}
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Se borrarán sus prendas, bordados, historial y trabajos de producción. Esta acción
              <strong> no se puede deshacer</strong>. Úsala para pedidos de prueba o creados por error;
              si el cliente desistió, mejor cancélalo para conservar el historial.
            </p>
            <label className="mt-4 block text-sm font-medium text-slate-700">
              Escribe <strong>{order.orderNumber}</strong> para confirmar
              <input
                value={deleteConfirmation}
                onChange={(event) => setDeleteConfirmation(event.target.value)}
                inputMode="numeric"
                autoFocus
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5"
              />
            </label>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setIsDeleteOpen(false)}
                disabled={deleteOrder.isPending}
                className="rounded-lg border border-slate-300 px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 sm:py-2.5"
              >
                Volver
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleteOrder.isPending || deleteConfirmation.trim() !== String(order.orderNumber)}
                className="rounded-lg bg-red-600 px-4 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50 sm:py-2.5"
              >
                {deleteOrder.isPending ? "Eliminando..." : "Eliminar definitivamente"}
              </button>
            </div>
          </div>
        </div>
      )}

      {isDeliverOpen && (
        <DeliverOrderDialog
          order={order}
          loading={createPayment.isPending || changeStatus.isPending}
          onClose={() => setIsDeliverOpen(false)}
          onConfirm={handleDeliver}
        />
      )}

      {isPaymentDialogOpen && (
        <OrderPaymentDialog
          order={order}
          open={isPaymentDialogOpen}
          loading={false}
          onClose={() => setIsPaymentDialogOpen(false)}
          onSubmit={handleSubmit}
        />
      )}
    </div>
  );
}

function OrderDetailSkeleton() {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <div className="h-5 w-32 animate-pulse rounded bg-slate-200" />

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="h-5 w-48 animate-pulse rounded bg-slate-200" />
        <div className="mt-4 h-8 w-72 animate-pulse rounded bg-slate-200" />
        <div className="mt-3 h-4 w-96 max-w-full animate-pulse rounded bg-slate-100" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <SkeletonCard />
          <SkeletonCard height="h-96" />
        </div>

        <div className="space-y-6">
          <SkeletonCard height="h-72" />
          <SkeletonCard height="h-64" />
        </div>
      </div>
    </div>
  );
}

function SkeletonCard({ height = "h-48" }: { height?: string }) {
  return (
    <div
      className={`animate-pulse rounded-2xl border border-slate-200 bg-white ${height}`}
    />
  );
}

function PageError({
  title,
  message,
  onBack,
}: {
  title: string;
  message: string;
  onBack: () => void;
}) {
  return (
    <div className="mx-auto flex min-h-[60vh] w-full max-w-xl items-center justify-center px-4">
      <div className="w-full rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
          !
        </div>

        <h1 className="mt-4 text-lg font-semibold text-slate-900">{title}</h1>

        <p className="mt-2 text-sm leading-6 text-slate-500">{message}</p>

        <button
          type="button"
          onClick={onBack}
          className="mt-5 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800"
        >
          Volver a pedidos
        </button>
      </div>
    </div>
  );
}
