import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, FileCheck2, FileClock } from "lucide-react";

import type { OrderDetail } from "../../../types";
import { useUpdateOrder, useUpdateTaxDocument } from "../../../hooks/useOrders";
import { useToast } from "../../../components/ui";
import { getApiErrorMessage } from "../../../lib/getApiErrorMessage";
import { TAX_DOCUMENT_LABELS, computeTaxTotals, type TaxDocumentType } from "../../../lib/tax";

import { TaxDocumentSelector } from "./TaxDocumentSelector";

function formatCurrency(value: string | number) {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(Number(value));
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("es-CL", { dateStyle: "medium" }).format(new Date(value));
}

interface OrderTaxDocumentCardProps {
  order: OrderDetail;
  canManage: boolean;
}

/**
 * Documento tributario del pedido: tipo (sin documento / boleta / factura),
 * IVA y control de emisión en el SII con su folio.
 */
export function OrderTaxDocumentCard({ order, canManage }: OrderTaxDocumentCardProps) {
  const toast = useToast();
  const updateOrder = useUpdateOrder(order.id);
  const updateTaxDocument = useUpdateTaxDocument(order.id);

  const [changing, setChanging] = useState(false);
  const [draftType, setDraftType] = useState<TaxDocumentType>(order.taxDocumentType);
  const [folio, setFolio] = useState("");

  const type = order.taxDocumentType ?? "NONE";
  const issued = Boolean(order.taxDocumentIssuedAt);
  const canIssue = type !== "NONE" && order.status !== "QUOTE" && order.status !== "CANCELLED";
  const canChangeType = canManage && !issued && order.status !== "CANCELLED";
  const missingTaxId = type === "FACTURA" && !order.customer.taxId;
  const missingInvoiceData =
    type === "FACTURA" && (!order.customer.companyName || !order.customer.businessActivity);

  const preview = computeTaxTotals(
    Number(order.subtotal),
    Number(order.discount),
    draftType,
  );

  async function saveType() {
    try {
      await updateOrder.mutateAsync({ taxDocumentType: draftType });
      toast.success("Documento actualizado", `El pedido queda con ${TAX_DOCUMENT_LABELS[draftType].toLowerCase()}.`);
      setChanging(false);
    } catch (error) {
      toast.error("No se pudo cambiar el documento", getApiErrorMessage(error));
    }
  }

  async function setIssued(nextIssued: boolean) {
    try {
      await updateTaxDocument.mutateAsync({
        issued: nextIssued,
        ...(nextIssued && folio.trim() ? { number: folio.trim() } : {}),
      });
      toast.success(
        nextIssued ? "Documento emitido" : "Emisión desmarcada",
        nextIssued ? "Quedó registrado para tu contabilidad." : "Ahora puedes modificar el documento.",
      );
      setFolio("");
    } catch (error) {
      toast.error("No se pudo actualizar", getApiErrorMessage(error));
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
        <h2 className="font-semibold text-slate-900">Documento tributario</h2>
        <span
          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
            type === "NONE"
              ? "bg-slate-100 text-slate-600"
              : issued
                ? "bg-emerald-100 text-emerald-800"
                : canIssue
                  ? "bg-amber-100 text-amber-800"
                  : "bg-indigo-50 text-indigo-700"
          }`}
        >
          {TAX_DOCUMENT_LABELS[type]}
          {type !== "NONE" && (issued ? " emitida" : canIssue ? " por emitir" : "")}
        </span>
      </div>

      <div className="space-y-4 p-5 sm:p-6">
        {changing ? (
          <div className="space-y-3">
            <TaxDocumentSelector value={draftType} onChange={setDraftType} disabled={updateOrder.isPending} />
            <p className="text-sm text-slate-600">
              Nuevo total: <strong className="text-slate-900">{formatCurrency(preview.total)}</strong>
              {preview.tax > 0 && ` (IVA ${formatCurrency(preview.tax)})`}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setChanging(false)}
                disabled={updateOrder.isPending}
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={saveType}
                disabled={updateOrder.isPending || draftType === type}
                className="flex-1 rounded-lg bg-slate-900 px-3 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {updateOrder.isPending ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </div>
        ) : (
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-500">{type === "BOLETA" ? "Neto (calculado)" : "Neto"}</dt>
              <dd className="font-medium text-slate-800">{formatCurrency(Number(order.total) - Number(order.taxAmount))}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">{type === "BOLETA" ? "IVA incluido" : "IVA 19 %"}</dt>
              <dd className="font-medium text-slate-800">{type === "NONE" ? "No aplica" : formatCurrency(order.taxAmount)}</dd>
            </div>
            <div className="flex justify-between border-t border-slate-100 pt-2">
              <dt className="font-semibold text-slate-900">Total a cobrar</dt>
              <dd className="font-bold text-slate-950">{formatCurrency(order.total)}</dd>
            </div>
          </dl>
        )}

        {!changing && canChangeType && (
          <button
            type="button"
            onClick={() => {
              setDraftType(type);
              setChanging(true);
            }}
            className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cambiar documento
          </button>
        )}

        {!changing && missingTaxId && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            Falta el RUT del cliente para emitir factura.{" "}
            <Link to={`/customers/${order.customer.id}`} className="font-semibold underline">
              Completar ficha
            </Link>
          </p>
        )}
        {!changing && !missingTaxId && missingInvoiceData && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
            Para la factura conviene registrar razón social y giro del cliente.{" "}
            <Link to={`/customers/${order.customer.id}`} className="font-semibold underline">
              Completar ficha
            </Link>
          </p>
        )}

        {!changing && canIssue && canManage && (
          issued ? (
            <div className="flex items-start gap-3 rounded-xl bg-emerald-50 p-3">
              <FileCheck2 size={20} className="mt-0.5 shrink-0 text-emerald-700" aria-hidden="true" />
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-semibold text-emerald-900">
                  Emitida{order.taxDocumentNumber ? ` · Folio ${order.taxDocumentNumber}` : ""}
                </p>
                <p className="text-emerald-800">{formatDate(order.taxDocumentIssuedAt!)}</p>
                <button
                  type="button"
                  onClick={() => setIssued(false)}
                  disabled={updateTaxDocument.isPending}
                  className="mt-2 text-xs font-medium text-emerald-800 underline disabled:opacity-50"
                >
                  Desmarcar emisión
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2 rounded-xl bg-amber-50 p-3">
              <p className="flex items-center gap-2 text-sm font-semibold text-amber-900">
                <FileClock size={18} aria-hidden="true" />
                Pendiente de emitir en el SII
              </p>
              <Link
                to={`/billing/issue?orderIds=${order.id}`}
                className="flex items-center justify-between gap-2 rounded-lg bg-amber-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-amber-700"
              >
                Preparar ficha para el SII
                <ChevronRight size={16} aria-hidden="true" />
              </Link>
              <Link
                to={`/billing?customerId=${order.customer.id}`}
                className="block text-xs font-medium text-amber-900 underline"
              >
                Facturar junto con otros pedidos de este cliente
              </Link>
              <p className="pt-1 text-xs text-amber-800">¿Ya lo emitiste? Anota el folio:</p>
              <div className="flex gap-2">
                <input
                  value={folio}
                  onChange={(event) => setFolio(event.target.value)}
                  placeholder="Folio (opcional)"
                  inputMode="numeric"
                  maxLength={40}
                  aria-label="Folio del documento"
                  className="min-w-0 flex-1 rounded-lg border border-amber-200 bg-white px-3 py-2.5 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setIssued(true)}
                  disabled={updateTaxDocument.isPending || missingTaxId}
                  className="shrink-0 rounded-lg border border-amber-300 bg-white px-3 py-2.5 text-sm font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
                >
                  Marcar emitida
                </button>
              </div>
            </div>
          )
        )}
      </div>
    </section>
  );
}
