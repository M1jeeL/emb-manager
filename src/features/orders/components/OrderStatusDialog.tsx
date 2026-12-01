import { useState } from "react";

import type { OrderStatus } from "../../../types";

interface OrderStatusDialogProps {
  currentStatus: OrderStatus;
  newStatus: OrderStatus;
  open: boolean;
  loading?: boolean;
  onClose: () => void;
  onConfirm: (status: OrderStatus, notes?: string) => Promise<void>;
}

export function OrderStatusDialog({
  currentStatus,
  newStatus,
  open,
  loading = false,
  onClose,
  onConfirm,
}: OrderStatusDialogProps) {
  const [notes, setNotes] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);

  if (!open) {
    return null;
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    setValidationError(null);

    if (newStatus === currentStatus) {
      setValidationError("Selecciona un estado diferente al actual.");
      return;
    }

    if (newStatus === "CANCELLED" && !notes.trim()) {
      setValidationError("Indica el motivo de la cancelación.");
      return;
    }

    await onConfirm(newStatus, notes.trim() || undefined);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 p-0 sm:items-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="order-status-dialog-title"
        className="w-full max-w-lg rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl"
      >
        <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2
                id="order-status-dialog-title"
                className="text-lg font-semibold text-slate-900"
              >
                {newStatus === "PENDING" && "¿Desea aceptar la cotización?"}
                {newStatus === "IN_PROGRESS" && "¿Desea iniciar la producción?"}
                {newStatus === "READY" && "¿Marcar como listo? Los trabajos de producción abiertos se cerrarán como completados."}
                {newStatus === "DELIVERED" && "¿Desea marcar como entregado?"}
                {newStatus === "CANCELLED" && "¿Desea cancelar el pedido?"}
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                {newStatus === "PENDING"
                  ? "Al aceptar, el precio y descuento quedan acordados y se bloquean para conservar el historial comercial."
                  : newStatus === "IN_PROGRESS"
                    ? "Al iniciar un pedido sin trabajos, se crearán automáticamente los trabajos pendientes por prenda y bordado. Después podrás asignar máquina y bordador en esta ficha."
                  : newStatus === "CANCELLED"
                    ? "El motivo quedará registrado. Los pedidos con pagos no se pueden cancelar hasta resolver la devolución o regularización."
                    : "El cambio quedará registrado en el historial."}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              aria-label="Cerrar"
            >
              ×
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-5 sm:p-6">
          <div>
            <label
              htmlFor="order-status-notes"
              className="block text-sm font-medium text-slate-700"
            >
              Nota del cambio
              {newStatus === "CANCELLED" && (
                <span className="ml-1 text-red-500">*</span>
              )}
            </label>

            <textarea
              id="order-status-notes"
              rows={3}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              disabled={loading}
              className="mt-1.5 block w-full resize-y rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200 disabled:bg-slate-100"
              placeholder="Ej. Cliente confirmó el pedido..."
            />
          </div>

          {validationError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
              {validationError}
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Guardando..." : "Confirmar cambio"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
