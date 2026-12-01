import { useState, type FormEvent } from "react";
import { Banknote, CreditCard, Landmark, PackageCheck, Wallet } from "lucide-react";

import type { OrderDetail, PaymentMethod } from "../../../types";

const METHOD_KEY = "emb-manager:last-payment-method";

const METHODS: Array<{ value: PaymentMethod; label: string; icon: typeof Banknote }> = [
  { value: "BANK_TRANSFER", label: "Transferencia", icon: Landmark },
  { value: "CASH", label: "Efectivo", icon: Banknote },
  { value: "DEBIT_CARD", label: "Débito", icon: CreditCard },
  { value: "CREDIT_CARD", label: "Crédito", icon: CreditCard },
  { value: "OTHER", label: "Otro", icon: Wallet },
];

function lastMethod(): PaymentMethod {
  try {
    const stored = window.localStorage.getItem(METHOD_KEY);
    if (METHODS.some((method) => method.value === stored)) return stored as PaymentMethod;
  } catch {
    // Sin almacenamiento disponible.
  }
  return "BANK_TRANSFER";
}

function formatCLP(value: number) {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(value);
}

export interface DeliverPayload {
  payment?: { amount: number; method: PaymentMethod };
  notes?: string;
}

interface DeliverOrderDialogProps {
  order: OrderDetail;
  loading: boolean;
  onClose: () => void;
  onConfirm: (payload: DeliverPayload) => Promise<void>;
}

/**
 * Entregar y cobrar en un paso: si queda saldo, propone registrarlo con el
 * último medio de pago usado.
 */
export function DeliverOrderDialog({ order, loading, onClose, onConfirm }: DeliverOrderDialogProps) {
  const balance = Math.max(0, Math.round(Number(order.total) - Number(order.paidAmount)));
  const [charge, setCharge] = useState(balance > 0);
  const [amount, setAmount] = useState(balance);
  const [method, setMethod] = useState<PaymentMethod>(lastMethod);
  const [notes, setNotes] = useState("");

  const remaining = charge ? balance - amount : balance;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (charge && amount > 0) {
      try {
        window.localStorage.setItem(METHOD_KEY, method);
      } catch {
        // Ignorado: solo es una preferencia.
      }
    }
    await onConfirm({
      ...(charge && amount > 0 ? { payment: { amount, method } } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 sm:items-center sm:p-4">
      <form
        onSubmit={submit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="deliver-title"
        className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl"
      >
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 id="deliver-title" className="flex items-center gap-2 text-lg font-semibold text-slate-900">
            <PackageCheck size={20} aria-hidden="true" />
            Entregar pedido #{order.orderNumber}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Total {formatCLP(Number(order.total))}
            {Number(order.paidAmount) > 0 && ` · pagado ${formatCLP(Number(order.paidAmount))}`}
          </p>
        </div>

        <div className="space-y-4 p-5">
          {balance === 0 ? (
            <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
              El pedido ya está pagado completo.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1" role="radiogroup" aria-label="Cobro">
                <button
                  type="button"
                  role="radio"
                  aria-checked={charge}
                  onClick={() => setCharge(true)}
                  className={`rounded-lg px-3 py-2.5 text-sm font-semibold ${charge ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}
                >
                  Cobrar ahora
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={!charge}
                  onClick={() => setCharge(false)}
                  className={`rounded-lg px-3 py-2.5 text-sm font-semibold ${!charge ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}
                >
                  Queda debiendo
                </button>
              </div>

              {charge ? (
                <>
                  <div>
                    <div className="mb-1.5 flex items-baseline justify-between">
                      <span className="text-sm font-medium text-slate-700">Monto recibido</span>
                      {amount !== balance && (
                        <button
                          type="button"
                          onClick={() => setAmount(balance)}
                          className="text-xs font-medium text-indigo-600"
                        >
                          Saldo completo
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">$</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={balance}
                        step={1}
                        required
                        value={amount || ""}
                        onChange={(event) =>
                          setAmount(Math.min(balance, Math.max(0, Math.round(Number(event.target.value) || 0))))
                        }
                        className="w-full rounded-xl border border-slate-300 py-3 pl-7 pr-3 text-lg font-bold text-slate-900"
                        aria-label="Monto recibido"
                      />
                    </div>
                    {remaining > 0 && (
                      <p className="mt-1 text-xs text-amber-700">Quedará un saldo de {formatCLP(remaining)}.</p>
                    )}
                  </div>

                  <div>
                    <span className="mb-1.5 block text-sm font-medium text-slate-700">Medio de pago</span>
                    <div className="flex flex-wrap gap-2">
                      {METHODS.map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          aria-pressed={method === option.value}
                          onClick={() => setMethod(option.value)}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-medium ${
                            method === option.value
                              ? "border-indigo-600 bg-indigo-600 text-white"
                              : "border-slate-200 bg-white text-slate-700"
                          }`}
                        >
                          <option.icon size={15} aria-hidden="true" />
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
                  Se entrega con {formatCLP(balance)} pendiente. Aparecerá en cobranza del dashboard.
                </p>
              )}
            </>
          )}

          <label className="block text-sm">
            <span className="mb-1 block font-medium text-slate-700">Nota (opcional)</span>
            <input
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              maxLength={300}
              placeholder="Ej. Retiró Camila"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-base sm:text-sm"
            />
          </label>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 px-5 py-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="rounded-lg border border-slate-300 px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 sm:py-2.5"
          >
            Volver
          </button>
          <button
            type="submit"
            disabled={loading || (charge && balance > 0 && amount <= 0)}
            className="rounded-lg bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 sm:py-2.5"
          >
            {loading
              ? "Guardando..."
              : charge && balance > 0 && amount > 0
                ? `Entregar y cobrar ${formatCLP(amount)}`
                : "Marcar como entregado"}
          </button>
        </div>
      </form>
    </div>
  );
}
