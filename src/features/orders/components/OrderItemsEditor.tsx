import { useMemo, useState } from "react";

import { useOrderPricing } from "../../../hooks/usePricing";
import type {
  Garment,
  Logo,
  OrderDetail,
  UpdateOrderItemsPayload,
} from "../../../types";

import { useUpdateOrderItems } from "../../../hooks/useOrders";
import { useCreateGarment } from "../../../hooks/useGarments";
import { useProduction } from "../../../hooks/useProduction";
import { useToast } from "../../../components/ui";
import { getApiErrorMessage } from "../../../lib/getApiErrorMessage";
import { computeTaxTotals } from "../../../lib/tax";

import { OrderGarmentSelector } from "./OrderGarmentSelector";
import { OrderItemCard } from "./OrderItemCard";

/* ============================================================
 * STATE
 * ============================================================ */

interface EditorLogo {
  key: string;
  /** Id del bordado guardado en el pedido (OrderItemLogo). */
  existingId?: string;
  /** Logo del catálogo cuando se agrega uno existente. */
  catalogLogo?: Logo;
  /** Id del logo del catálogo de un bordado ya guardado. */
  catalogLogoId?: string;
  /** true cuando el logo se creará junto con el cambio. */
  isNew: boolean;
  name: string;
  unitPrice: string;
  catalogPrice?: string;
  quantity: number;
  placement: string;
  notes: string;
}

interface EditorItem {
  key: string;
  existingId?: string;
  garment: Garment | null;
  quantity: number;
  description: string;
  size: string;
  color: string;
  notes: string;
  logos: EditorLogo[];
}

function toGarment(garment: OrderDetail["items"][number]["garment"]): Garment {
  return {
    ...garment,
    organizationId: "",
    createdAt: "",
    updatedAt: "",
  };
}

function fromOrder(order: OrderDetail): EditorItem[] {
  return order.items.map((item) => ({
    key: item.id,
    existingId: item.id,
    garment: toGarment(item.garment),
    quantity: item.quantity,
    description: item.description ?? "",
    size: item.size ?? "",
    color: item.color ?? "",
    notes: item.notes ?? "",
    logos: item.logos.map((logo) => ({
      key: logo.id,
      existingId: logo.id,
      catalogLogoId: logo.logoId,
      isNew: false,
      name: logo.logoName,
      unitPrice: String(Number(logo.unitPrice)),
      catalogPrice: logo.logo?.currentPrice,
      quantity: logo.quantity,
      placement: logo.placement ?? "",
      notes: logo.notes ?? "",
    })),
  }));
}

function emptyItem(): EditorItem {
  return {
    key: crypto.randomUUID(),
    garment: null,
    quantity: 1,
    description: "",
    size: "",
    color: "",
    notes: "",
    logos: [],
  };
}

function money(value: string) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : NaN;
}

function normalizePrice(value: string) {
  const parsed = Math.round(money(value) * 100) / 100;
  return String(parsed);
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(value);
}

/* ============================================================
 * COMPONENT
 * ============================================================ */

interface OrderItemsEditorProps {
  order: OrderDetail;
  /** saved = true cuando se guardaron los cambios. */
  onDone: (saved: boolean) => void;
  /** Mensaje destacado arriba del editor (p. ej. qué pasa al guardar). */
  intro?: string;
  /** Texto del botón guardar. */
  saveLabel?: string;
}

export function OrderItemsEditor({ order, onDone, intro, saveLabel = "Guardar" }: OrderItemsEditorProps) {
  const toast = useToast();
  const updateItems = useUpdateOrderItems(order.id);
  const createGarment = useCreateGarment();

  const [items, setItems] = useState<EditorItem[]>(() => {
    const current = fromOrder(order);
    return current.length > 0 ? current : [emptyItem()];
  });
  const [reason, setReason] = useState("");
  const pricing = useOrderPricing(
    items.flatMap((item) =>
      item.logos.map((logo) => ({
        logoId: logo.catalogLogo?.id ?? logo.catalogLogoId,
        quantity: logo.quantity,
      })),
    ),
  );
  const [validationError, setValidationError] = useState<string | null>(null);

  const isQuote = order.status === "QUOTE";
  // Registrar por primera vez el detalle de un pedido sin prendas no exige motivo.
  const completingDetail = order.items.length === 0;
  const reasonRequired = !isQuote && !completingDetail;
  const busy = updateItems.isPending || createGarment.isPending;

  // Cantidades ya asignadas a producción (trabajos no cancelados).
  const { data: production } = useProduction(
    { orderId: order.id, limit: 100 },
    order._count.productionJobs > 0,
  );

  const assigned = useMemo(() => {
    const byItem = new Map<string, number>();
    const byLogo = new Map<string, number>();
    const withoutLogo = new Map<string, number>();

    for (const job of production?.data ?? []) {
      if (job.status === "CANCELLED") continue;

      byItem.set(job.orderItemId, (byItem.get(job.orderItemId) ?? 0) + job.quantity);

      if (job.orderItemLogoId) {
        byLogo.set(job.orderItemLogoId, (byLogo.get(job.orderItemLogoId) ?? 0) + job.quantity);
      } else {
        withoutLogo.set(job.orderItemId, (withoutLogo.get(job.orderItemId) ?? 0) + job.quantity);
      }
    }

    return { byItem, byLogo, withoutLogo };
  }, [production]);

  const subtotal = items.reduce(
    (sum, item) =>
      sum +
      item.logos.reduce(
        (logoSum, logo) => logoSum + (money(logo.unitPrice) || 0) * logo.quantity,
        0,
      ),
    0,
  );
  const discount = Number(order.discount);
  const paid = Number(order.paidAmount);
  const taxTotals = computeTaxTotals(subtotal, discount, order.taxDocumentType ?? "NONE");
  const total = taxTotals.total;
  const previousTotal = Number(order.total);
  const difference = total - previousTotal;

  /* ---------------------------- helpers --------------------------- */

  function updateItem(key: string, changes: Partial<EditorItem>) {
    setValidationError(null);
    setItems((current) =>
      current.map((item) => (item.key === key ? { ...item, ...changes } : item)),
    );
  }

  function updateLogo(itemKey: string, logoKey: string, changes: Partial<EditorLogo>) {
    setValidationError(null);
    setItems((current) =>
      current.map((item) =>
        item.key === itemKey
          ? {
              ...item,
              logos: item.logos.map((logo) =>
                logo.key === logoKey ? { ...logo, ...changes } : logo,
              ),
            }
          : item,
      ),
    );
  }

  function handleItemQuantity(itemKey: string, quantity: number) {
    if (!Number.isInteger(quantity) || quantity < 1) return;

    setItems((current) =>
      current.map((item) =>
        item.key === itemKey
          ? {
              ...item,
              quantity,
              // Bordados en todas las prendas siguen la cantidad; el resto se recorta.
              logos: item.logos.map((logo) => ({
                ...logo,
                quantity:
                  logo.quantity === item.quantity ? quantity : Math.min(logo.quantity, quantity),
              })),
            }
          : item,
      ),
    );
  }

  function handleAddLogo(itemKey: string, logo: Logo) {
    setValidationError(null);
    setItems((current) =>
      current.map((item) => {
        if (item.key !== itemKey) return item;

        const repeated = item.logos.some(
          (entry) => entry.catalogLogo?.id === logo.id || entry.name === logo.name,
        );

        if (repeated) return item;

        return {
          ...item,
          logos: [
            ...item.logos,
            {
              key: crypto.randomUUID(),
              catalogLogo: logo,
              isNew: false,
              name: logo.name,
              unitPrice: String(Number(logo.currentPrice)),
              catalogPrice: logo.currentPrice,
              quantity: item.quantity,
              placement: "",
              notes: "",
            },
          ],
        };
      }),
    );
  }

  function handleCreateLogo(itemKey: string, name: string) {
    const cleanName = name.trim();
    if (!cleanName) return;

    const priceInput = window.prompt(`Precio del bordado "${cleanName}"`, "0");
    if (priceInput === null) return;

    const price = money(priceInput);
    if (!Number.isFinite(price) || price < 0) {
      toast.error("Precio inválido", "Ingresa un monto mayor o igual a 0.");
      return;
    }

    setItems((current) =>
      current.map((item) =>
        item.key === itemKey
          ? {
              ...item,
              logos: [
                ...item.logos,
                {
                  key: crypto.randomUUID(),
                  isNew: true,
                  name: cleanName,
                  unitPrice: String(price),
                  quantity: item.quantity,
                  placement: "",
                  notes: "",
                },
              ],
            }
          : item,
      ),
    );
  }

  function removeLogo(itemKey: string, logoKey: string) {
    setValidationError(null);
    setItems((current) =>
      current.map((item) =>
        item.key === itemKey
          ? { ...item, logos: item.logos.filter((logo) => logo.key !== logoKey) }
          : item,
      ),
    );
  }

  function removeItem(itemKey: string) {
    setValidationError(null);
    setItems((current) =>
      current.length <= 1 ? current : current.filter((item) => item.key !== itemKey),
    );
  }

  async function handleCreateGarment(itemKey: string, name: string) {
    const cleanName = name.trim();
    if (!cleanName) return;

    try {
      const garment = await createGarment.mutateAsync({ name: cleanName });
      updateItem(itemKey, { garment });
      toast.success("Prenda creada", `${garment.name} se agregó al catálogo.`);
    } catch (error) {
      toast.error("No se pudo crear la prenda", getApiErrorMessage(error));
    }
  }

  /* --------------------------- validation ------------------------- */

  function validate(): string | null {
    if (items.length === 0) return "El pedido debe tener al menos una prenda.";

    for (const [index, item] of items.entries()) {
      const label = `la prenda ${index + 1}`;

      if (!item.garment) return `Selecciona el tipo de prenda para ${label}.`;
      if (!Number.isInteger(item.quantity) || item.quantity < 1) {
        return `La cantidad de ${label} debe ser un número entero mayor a 0.`;
      }
      if (item.logos.length === 0) return `Agrega al menos un bordado a ${label}.`;

      for (const logo of item.logos) {
        const price = money(logo.unitPrice);

        if (logo.unitPrice.trim() === "" || !Number.isFinite(price) || price < 0) {
          return `El precio de "${logo.name}" debe ser un monto mayor o igual a 0.`;
        }
        if (!Number.isInteger(logo.quantity) || logo.quantity < 1) {
          return `La cantidad de "${logo.name}" debe ser mayor a 0.`;
        }
        if (logo.quantity > item.quantity) {
          return `"${logo.name}" no puede aplicarse a más prendas que las de ${label}.`;
        }
        const inProduction = logo.existingId ? assigned.byLogo.get(logo.existingId) ?? 0 : 0;
        if (logo.quantity < inProduction) {
          return `"${logo.name}" ya tiene ${inProduction} unidades en producción.`;
        }
      }
    }

    if (discount > subtotal) {
      return `El descuento acordado (${formatCurrency(discount)}) supera el nuevo subtotal.`;
    }
    if (total < paid) {
      return `El nuevo total (${formatCurrency(total)}) quedaría bajo lo ya pagado (${formatCurrency(paid)}).`;
    }
    if (reasonRequired && !reason.trim()) {
      return "Indica el motivo del cambio: la cotización ya fue aceptada.";
    }

    return null;
  }

  function buildPayload(): UpdateOrderItemsPayload {
    return {
      ...(reason.trim() ? { reason: reason.trim() } : {}),
      items: items.map((item) => ({
        ...(item.existingId ? { id: item.existingId } : {}),
        garmentId: item.garment!.id,
        quantity: item.quantity,
        description: item.description.trim() || undefined,
        size: item.size.trim() || undefined,
        color: item.color.trim() || undefined,
        notes: item.notes.trim() || undefined,
        logos: item.logos.map((logo) => {
          const common = {
            quantity: logo.quantity,
            placement: logo.placement.trim() || undefined,
            notes: logo.notes.trim() || undefined,
          };

          if (logo.existingId) {
            return { id: logo.existingId, unitPrice: normalizePrice(logo.unitPrice), ...common };
          }

          if (logo.isNew) {
            return {
              logo: { name: logo.name, currentPrice: normalizePrice(logo.unitPrice) },
              ...common,
            };
          }

          return {
            logoId: logo.catalogLogo!.id,
            unitPrice: normalizePrice(logo.unitPrice),
            ...common,
          };
        }),
      })),
    };
  }

  async function handleSave() {
    const error = validate();

    if (error) {
      setValidationError(error);
      toast.error("Revisa el detalle", error);
      return;
    }

    try {
      await updateItems.mutateAsync(buildPayload());
      if (!intro) toast.success("Prendas actualizadas", "Los totales del pedido se recalcularon.");
      onDone(true);
    } catch (requestError) {
      const message = getApiErrorMessage(requestError);
      setValidationError(message);
      toast.error("No se pudo guardar", message);
    }
  }

  /* ------------------------------ view ---------------------------- */

  return (
    <section className="rounded-2xl border border-indigo-200 bg-white shadow-sm">
      <div className="flex flex-col gap-2 border-b border-slate-100 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <h2 className="font-semibold text-slate-900">
            {completingDetail ? "Registrar detalle del pedido" : "Editar prendas y precios"}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Cambia cantidades, precios acordados, tallas, bordados o agrega y quita prendas.
          </p>
        </div>
        {reasonRequired && (
          <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700">
            Pedido aceptado: el cambio quedará en el historial comercial
          </span>
        )}
      </div>

      {intro && (
        <p className="mx-3 mt-3 rounded-xl bg-indigo-50 px-4 py-3 text-sm text-indigo-900 sm:mx-6 sm:mt-6">{intro}</p>
      )}

      <div className="space-y-4 p-3 sm:p-6">
        {items.map((item, index) => {
          const itemAssigned = item.existingId ? assigned.byItem.get(item.existingId) ?? 0 : 0;
          const hasProduction = itemAssigned > 0;

          if (!item.garment) {
            return (
              <div key={item.key} className="rounded-xl border border-dashed border-slate-300 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-sm font-medium text-slate-700">Nueva prenda #{index + 1}</p>
                  <button
                    type="button"
                    onClick={() => removeItem(item.key)}
                    disabled={busy || items.length <= 1}
                    className="rounded-md px-2 py-1 text-sm text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                  >
                    Quitar
                  </button>
                </div>
                <OrderGarmentSelector
                  value={null}
                  onChange={(garment) => garment && updateItem(item.key, { garment })}
                  onCreateNew={(name) => handleCreateGarment(item.key, name)}
                  disabled={busy}
                />
              </div>
            );
          }

          return (
            <OrderItemCard
              key={item.key}
              pricing={pricing}
              index={items.length > 1 ? index + 1 : undefined}
              garment={item.garment}
              quantity={item.quantity}
              description={item.description}
              notes={item.notes}
              size={item.size}
              color={item.color}
              notice={hasProduction ? `${itemAssigned} unidades ya asignadas a producción` : undefined}
              removable={!hasProduction && items.length > 1}
              minQuantity={item.existingId ? assigned.withoutLogo.get(item.existingId) ?? 1 : 1}
              onDetailsChange={(changes) =>
                updateItem(item.key, changes as Partial<EditorItem>)
              }
              onLogoPlacementChange={(logoKey, placement) =>
                updateLogo(item.key, logoKey, { placement })
              }
              onLogoPriceChange={(logoKey, unitPrice) =>
                updateLogo(item.key, logoKey, { unitPrice })
              }
              logos={item.logos.map((logo) => {
                const inProduction = logo.existingId
                  ? assigned.byLogo.get(logo.existingId) ?? 0
                  : 0;

                return {
                  id: logo.key,
                  logoId: logo.catalogLogo?.id ?? logo.catalogLogoId ?? logo.key,
                  name: logo.isNew ? `${logo.name} (nuevo)` : logo.name,
                  unitPrice: logo.unitPrice,
                  catalogPrice: logo.isNew ? undefined : logo.catalogPrice,
                  quantity: logo.quantity,
                  placement: logo.placement,
                  minQuantity: inProduction || undefined,
                  lockedHint: inProduction ? `${inProduction} en producción` : undefined,
                  removable: inProduction === 0,
                };
              })}
              customerId={order.customer.id}
              onQuantityChange={(quantity) => handleItemQuantity(item.key, quantity)}
              onAddLogo={(logo) => handleAddLogo(item.key, logo)}
              onCreateNewLogo={(name) => handleCreateLogo(item.key, name)}
              onLogoQuantityChange={(logoKey, quantity) => {
                if (!Number.isInteger(quantity) || quantity < 1) return;
                updateLogo(item.key, logoKey, { quantity: Math.min(quantity, item.quantity) });
              }}
              onRemoveLogo={(logoKey) => removeLogo(item.key, logoKey)}
              onRemove={() => removeItem(item.key)}
              disabled={busy}
            />
          );
        })}

        <button
          type="button"
          onClick={() => setItems((current) => [...current, emptyItem()])}
          disabled={busy}
          className="w-full rounded-xl border-2 border-dashed border-slate-300 px-4 py-3 text-sm font-medium text-slate-600 transition hover:border-indigo-400 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-50"
        >
          + Agregar prenda
        </button>

        <div className="grid gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-[1fr_auto]">
          <label className="text-sm font-medium text-slate-700">
            {completingDetail ? "Comentario" : "Motivo del cambio"} {reasonRequired ? "(obligatorio)" : "(opcional)"}
            <textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={500}
              rows={2}
              disabled={busy}
              placeholder="Ej. El cliente agregó 10 poleras talla L y se acordó precio especial"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
            />
          </label>

          <dl className="min-w-56 space-y-1 text-sm">
            <div className="flex justify-between gap-6">
              <dt className="text-slate-500">Subtotal</dt>
              <dd className="font-medium text-slate-800">{formatCurrency(subtotal)}</dd>
            </div>
            {discount > 0 && (
              <div className="flex justify-between gap-6">
                <dt className="text-slate-500">Descuento</dt>
                <dd className="font-medium text-slate-800">−{formatCurrency(discount)}</dd>
              </div>
            )}
            {order.taxDocumentType === "FACTURA" && (
              <div className="flex justify-between gap-6">
                <dt className="text-slate-500">IVA 19 %</dt>
                <dd className="font-medium text-slate-800">{formatCurrency(taxTotals.tax)}</dd>
              </div>
            )}
            <div className="flex justify-between gap-6 border-t border-slate-200 pt-1">
              <dt className="font-semibold text-slate-700">Nuevo total</dt>
              <dd className="font-bold text-slate-950">{formatCurrency(total)}</dd>
            </div>
            {difference !== 0 && (
              <div className="flex justify-between gap-6 text-xs">
                <dt className="text-slate-500">Antes {formatCurrency(previousTotal)}</dt>
                <dd className={difference > 0 ? "text-emerald-700" : "text-red-700"}>
                  {difference > 0 ? "+" : "−"}
                  {formatCurrency(Math.abs(difference))}
                </dd>
              </div>
            )}
            {paid > 0 && (
              <div className="flex justify-between gap-6 text-xs">
                <dt className="text-slate-500">Pagado</dt>
                <dd className="text-slate-700">{formatCurrency(paid)}</dd>
              </div>
            )}
          </dl>
        </div>

        {validationError && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
            {validationError}
          </div>
        )}

        {/* Barra fija en celular con el nuevo total y guardar. */}
        <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-[0_-4px_12px_rgba(15,23,42,0.06)] backdrop-blur lg:hidden">
          <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-slate-500">Nuevo total</p>
              <p className="truncate text-lg font-bold text-slate-950">{formatCurrency(total)}</p>
            </div>
            <div className="flex shrink-0 gap-2">
              <button
                type="button"
                onClick={() => onDone(false)}
                disabled={busy}
                className="rounded-lg border border-slate-300 px-3 py-3 text-sm font-medium text-slate-700 disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={busy}
                className="rounded-lg bg-slate-900 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                {updateItems.isPending ? "Guardando..." : saveLabel}
              </button>
            </div>
          </div>
        </div>
        <div className="h-16 lg:hidden" aria-hidden="true" />

        <div className="hidden flex-col-reverse gap-2 sm:flex-row sm:justify-end lg:flex">
          <button
            type="button"
            onClick={() => onDone(false)}
            disabled={busy}
            className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={busy}
            className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {updateItems.isPending ? "Guardando..." : saveLabel === "Guardar" ? "Guardar prendas" : saveLabel}
          </button>
        </div>
      </div>
    </section>
  );
}
