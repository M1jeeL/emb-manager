import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";

import { useOrder } from "../../../hooks/useOrders";
import { useLogoPrimaryImage } from "../../../hooks/useLogoPreview";
import { organizationApi } from "../../../api/organization.api";
import { useToast } from "../../../components/ui";
import { getApiErrorMessage } from "../../../lib/getApiErrorMessage";

import type { OrderDetail } from "../../../types";

/* ============================================================
 * PREFERENCIAS (se recuerdan por navegador)
 * ============================================================ */

const PREFS_KEY = "emb-manager:document-prefs";

interface DocumentPrefs {
  validityDays: number;
  terms: string;
  showImages: boolean;
  showNotes: boolean;
  showPlacement: boolean;
}

const DEFAULT_PREFS: DocumentPrefs = {
  validityDays: 15,
  terms:
    "Valores expresados en pesos chilenos.\nEl plazo de entrega se confirma al aprobar la cotización y el diseño.",
  showImages: true,
  showNotes: true,
  showPlacement: true,
};

function loadPrefs(): DocumentPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    return raw ? { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<DocumentPrefs>) } : DEFAULT_PREFS;
  } catch {
    return DEFAULT_PREFS;
  }
}

function savePrefs(prefs: DocumentPrefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Modo privado o almacenamiento bloqueado: se usan los valores por defecto.
  }
}

/* ============================================================
 * FORMATO
 * ============================================================ */

function formatCurrency(value: string | number) {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(Number(value));
}

function formatDate(value: string | Date | null | undefined) {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("es-CL", { dateStyle: "long" }).format(date);
}

function addDays(value: string, days: number) {
  const date = new Date(value);
  date.setDate(date.getDate() + days);
  return date;
}

function slug(value: string) {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
}

/** Número para wa.me: solo dígitos; agrega 56 a móviles chilenos de 9 dígitos. */
function whatsappNumber(phone: string | null) {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 9 && digits.startsWith("9")) return `56${digits}`;
  return digits.length >= 8 ? digits : null;
}

function documentTitle(order: OrderDetail) {
  return order.status === "QUOTE" ? "Cotización" : "Nota de pedido";
}

function buildSummaryText(order: OrderDetail, workshopName: string, validUntil: Date | null) {
  const lines = [
    `Hola ${order.customer.name}, te comparto la ${documentTitle(order).toLowerCase()} N° ${order.orderNumber} de ${workshopName}:`,
    "",
    ...order.items.map((item) => {
      const variant = [item.size && `talla ${item.size}`, item.color].filter(Boolean).join(", ");
      const logos = item.logos.map((logo) => logo.logoName).join(" + ");
      return `• ${item.quantity} × ${item.garment.name}${variant ? ` (${variant})` : ""} — ${logos}: ${formatCurrency(item.subtotal)}`;
    }),
    "",
    ...(Number(order.discount) > 0 ? [`Descuento: −${formatCurrency(order.discount)}`] : []),
    ...(order.taxDocumentType === "FACTURA" ? [`IVA 19 %: ${formatCurrency(order.taxAmount)}`] : []),
    `Total${order.taxDocumentType === "BOLETA" ? " (IVA incluido)" : order.taxDocumentType === "NONE" ? " (sin IVA)" : ""}: ${formatCurrency(order.total)}`,
    ...(validUntil ? [`Válida hasta el ${formatDate(validUntil)}.`] : []),
    "",
    "Adjunto el documento en PDF. Quedo atento a tu confirmación.",
  ];

  return lines.join("\n");
}

/* ============================================================
 * PAGE
 * ============================================================ */

export function OrderDocumentPage() {
  const { id = "" } = useParams<{ id: string }>();
  const toast = useToast();
  const { data: order, isLoading, isError, error } = useOrder(id);
  const workshop = useQuery({
    queryKey: ["organization", "current"],
    queryFn: organizationApi.getCurrent,
    staleTime: 10 * 60 * 1000,
  });

  const [prefs, setPrefs] = useState<DocumentPrefs>(loadPrefs);

  useEffect(() => savePrefs(prefs), [prefs]);

  // El título del documento define el nombre sugerido al guardar como PDF.
  useEffect(() => {
    if (!order) return;
    const previous = document.title;
    document.title = `${documentTitle(order)}-${order.orderNumber}-${slug(order.customer.name)}`;
    return () => {
      document.title = previous;
    };
  }, [order]);

  const isQuote = order?.status === "QUOTE";
  const validUntil = useMemo(
    () => (order && isQuote && prefs.validityDays > 0 ? addDays(order.orderedAt, prefs.validityDays) : null),
    [order, isQuote, prefs.validityDays],
  );

  if (isLoading) {
    return <div className="p-10 text-center text-slate-500">Preparando documento…</div>;
  }

  if (isError || !order) {
    return (
      <div className="mx-auto max-w-lg p-10 text-center">
        <p className="text-red-700">{isError ? getApiErrorMessage(error) : "Pedido no encontrado."}</p>
        <Link to="/orders" className="mt-4 inline-block text-indigo-600">Volver a pedidos</Link>
      </div>
    );
  }

  const org = workshop.data;
  const workshopName = org?.name ?? "Taller";
  const summary = buildSummaryText(order, workshopName, validUntil);
  const whatsapp = whatsappNumber(order.customer.phone);
  const units = order.items.reduce((sum, item) => sum + item.quantity, 0);

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(summary);
      toast.success("Mensaje copiado", "Pégalo en WhatsApp o en un correo.");
    } catch {
      toast.error("No se pudo copiar", "Tu navegador bloqueó el portapapeles.");
    }
  }

  function update<K extends keyof DocumentPrefs>(key: K, value: DocumentPrefs[K]) {
    setPrefs((current) => ({ ...current, [key]: value }));
  }

  return (
    <div className="min-h-screen bg-slate-100 print:bg-white">
      <style>{`@page { size: A4; margin: 14mm; } @media print { html, body { background: #fff; } }`}</style>

      {/* ---------------------- Barra de acciones ---------------------- */}
      <div className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3 px-4 py-3">
          <Link to={`/orders/${order.id}`} className="text-sm font-medium text-slate-600 hover:text-slate-900">
            ← Volver al pedido
          </Link>

          <div className="ml-auto flex flex-wrap gap-2">
            <button
              type="button"
              onClick={copySummary}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Copiar mensaje
            </button>
            {whatsapp && (
              <a
                href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(summary)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg border border-emerald-300 px-3 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-50"
              >
                WhatsApp
              </a>
            )}
            {order.customer.email && (
              <a
                href={`mailto:${order.customer.email}?subject=${encodeURIComponent(`${documentTitle(order)} N° ${order.orderNumber} - ${workshopName}`)}&body=${encodeURIComponent(summary)}`}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Correo
              </a>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Descargar PDF
            </button>
          </div>
        </div>

        <details className="mx-auto max-w-5xl px-4 pb-3 text-sm">
          <summary className="cursor-pointer text-slate-600">Opciones del documento</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {isQuote && (
              <label className="text-slate-700">
                Validez (días)
                <input
                  type="number"
                  min={0}
                  max={365}
                  value={prefs.validityDays}
                  onChange={(event) => update("validityDays", Math.max(0, Math.min(365, Number(event.target.value) || 0)))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </label>
            )}
            <div className="flex flex-col gap-1.5 text-slate-700">
              {([
                ["showImages", "Mostrar imágenes de los diseños"],
                ["showPlacement", "Mostrar ubicación de cada bordado"],
                ["showNotes", "Mostrar notas e instrucciones"],
              ] as const).map(([key, label]) => (
                <label key={key} className="flex items-center gap-2">
                  <input type="checkbox" checked={prefs[key]} onChange={(event) => update(key, event.target.checked)} />
                  {label}
                </label>
              ))}
            </div>
            <label className="text-slate-700 sm:col-span-2">
              Condiciones (se recuerdan para los próximos documentos)
              <textarea
                value={prefs.terms}
                onChange={(event) => update("terms", event.target.value.slice(0, 1500))}
                rows={3}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
          </div>
        </details>
      </div>

      {/* --------------------------- Documento --------------------------- */}
      <article className="mx-auto my-6 max-w-[210mm] bg-white p-10 text-[13px] leading-relaxed text-slate-800 shadow-sm print:my-0 print:max-w-none print:p-0 print:shadow-none">
        <header className="flex flex-col gap-6 border-b-2 border-slate-900 pb-5 sm:flex-row sm:items-start sm:justify-between print:flex-row">
          <div>
            <p className="text-xl font-bold text-slate-950">{workshopName}</p>
            <div className="mt-1 space-y-0.5 text-xs text-slate-600">
              {org?.taxId && <p>RUT {org.taxId}</p>}
              {(org?.address || org?.city) && <p>{[org?.address, org?.city].filter(Boolean).join(", ")}</p>}
              {(org?.phone || org?.email) && <p>{[org?.phone, org?.email].filter(Boolean).join(" · ")}</p>}
            </div>
          </div>

          <div className="text-left sm:text-right print:text-right">
            <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">{documentTitle(order)}</p>
            <p className="text-2xl font-bold text-slate-950">N° {order.orderNumber}</p>
            <p className="mt-1 text-xs text-slate-600">Emitida el {formatDate(order.orderedAt)}</p>
            {validUntil && <p className="text-xs text-slate-600">Válida hasta el {formatDate(validUntil)}</p>}
            {order.promisedAt && <p className="text-xs text-slate-600">Entrega estimada: {formatDate(order.promisedAt)}</p>}
          </div>
        </header>

        <section className="mt-5 grid gap-1 rounded-md bg-slate-50 p-4 print:bg-slate-50">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Cliente</p>
          <p className="text-base font-semibold text-slate-950">{order.customer.name}</p>
          <p className="text-xs text-slate-600">
            {[order.customer.companyName, order.customer.taxId && `RUT ${order.customer.taxId}`, order.taxDocumentType === "FACTURA" && order.customer.businessActivity && `Giro ${order.customer.businessActivity}`].filter(Boolean).join(" · ")}
          </p>
          <p className="text-xs text-slate-600">
            {[order.customer.phone, order.customer.email, [order.customer.address, order.customer.city].filter(Boolean).join(", ")].filter(Boolean).join(" · ")}
          </p>
        </section>

        <table className="mt-6 w-full border-collapse">
          <thead>
            <tr className="border-b border-slate-300 text-left text-[11px] uppercase tracking-wide text-slate-500">
              <th className="py-2 pr-3 font-semibold">Detalle</th>
              <th className="w-16 py-2 pr-3 text-right font-semibold">Cant.</th>
              <th className="w-24 py-2 pr-3 text-right font-semibold">Precio unit.</th>
              <th className="w-28 py-2 text-right font-semibold">Total</th>
            </tr>
          </thead>
          <tbody>
            {order.items.length === 0 && (
              <tr>
                <td colSpan={4} className="py-6 text-center text-slate-500">
                  Detalle de prendas y cantidades por confirmar al finalizar el trabajo.
                </td>
              </tr>
            )}
            {order.items.map((item) => (
              <ItemRows key={item.id} item={item} prefs={prefs} />
            ))}
          </tbody>
        </table>

        <div className="mt-4 flex justify-end break-inside-avoid">
          <dl className="w-64 space-y-1">
            <div className="flex justify-between text-slate-600">
              <dt>{units} {units === 1 ? "prenda" : "prendas"} · Subtotal</dt>
              <dd>{formatCurrency(order.subtotal)}</dd>
            </div>
            {Number(order.discount) > 0 && (
              <div className="flex justify-between text-slate-600">
                <dt>Descuento</dt>
                <dd>−{formatCurrency(order.discount)}</dd>
              </div>
            )}
            {order.taxDocumentType === "FACTURA" && (
              <>
                <div className="flex justify-between text-slate-600">
                  <dt>Neto</dt>
                  <dd>{formatCurrency(Number(order.total) - Number(order.taxAmount))}</dd>
                </div>
                <div className="flex justify-between text-slate-600">
                  <dt>IVA 19 %</dt>
                  <dd>{formatCurrency(order.taxAmount)}</dd>
                </div>
              </>
            )}
            <div className="flex justify-between border-t-2 border-slate-900 pt-1.5 text-base font-bold text-slate-950">
              <dt>Total</dt>
              <dd>{formatCurrency(order.total)}</dd>
            </div>
            <p className="text-right text-[11px] text-slate-500">
              {order.taxDocumentType === "FACTURA"
                ? "Se emitirá factura electrónica"
                : order.taxDocumentType === "BOLETA"
                  ? "IVA incluido · Se emitirá boleta"
                  : "Valores sin IVA"}
            </p>
            {!isQuote && Number(order.paidAmount) > 0 && (
              <>
                <div className="flex justify-between text-slate-600">
                  <dt>Pagado</dt>
                  <dd>{formatCurrency(order.paidAmount)}</dd>
                </div>
                <div className="flex justify-between font-semibold text-slate-900">
                  <dt>Saldo</dt>
                  <dd>{formatCurrency(Number(order.total) - Number(order.paidAmount))}</dd>
                </div>
              </>
            )}
          </dl>
        </div>

        {prefs.showNotes && order.notes && (
          <section className="mt-6 break-inside-avoid">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Observaciones</p>
            <p className="mt-1 whitespace-pre-wrap">{order.notes}</p>
          </section>
        )}

        {prefs.terms.trim() && (
          <section className="mt-6 break-inside-avoid border-t border-slate-200 pt-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Condiciones</p>
            <p className="mt-1 whitespace-pre-wrap text-xs text-slate-600">{prefs.terms}</p>
          </section>
        )}

        {isQuote && (
          <section className="mt-12 grid grid-cols-2 gap-10 break-inside-avoid text-center text-xs text-slate-500">
            <div className="border-t border-slate-400 pt-2">{workshopName}</div>
            <div className="border-t border-slate-400 pt-2">Aceptación del cliente</div>
          </section>
        )}
      </article>
    </div>
  );
}

/* ============================================================
 * FILAS DE UNA PRENDA
 * ============================================================ */

function ItemRows({ item, prefs }: { item: OrderDetail["items"][number]; prefs: DocumentPrefs }) {
  const variant = [item.size && `Talla ${item.size}`, item.color && `Color ${item.color}`].filter(Boolean).join(" · ");

  return (
    <>
      <tr className="break-inside-avoid">
        <td colSpan={4} className="pt-4 pb-1">
          <p className="font-semibold text-slate-950">
            {item.quantity} × {item.garment.name}
          </p>
          {variant && <p className="text-xs text-slate-600">{variant}</p>}
          {prefs.showNotes && item.description && <p className="text-xs text-slate-600">{item.description}</p>}
        </td>
      </tr>
      {item.logos.map((logo) => (
        <tr key={logo.id} className="break-inside-avoid border-b border-slate-100 align-top">
          <td className="py-1.5 pr-3 pl-4">
            <div className="flex items-start gap-3">
              {prefs.showImages && <DesignThumb logoId={logo.logoId} />}
              <div>
                <p>Bordado «{logo.logoName}»</p>
                {prefs.showPlacement && logo.placement && (
                  <p className="text-xs text-slate-500">Ubicación: {logo.placement}</p>
                )}
              </div>
            </div>
          </td>
          <td className="py-1.5 pr-3 text-right">{logo.quantity}</td>
          <td className="py-1.5 pr-3 text-right">{formatCurrency(logo.unitPrice)}</td>
          <td className="py-1.5 text-right font-medium">{formatCurrency(Number(logo.unitPrice) * logo.quantity)}</td>
        </tr>
      ))}
      <tr className="border-b border-slate-300">
        <td colSpan={3} className="py-1.5 pr-3 text-right text-xs text-slate-500">Subtotal {item.garment.name}</td>
        <td className="py-1.5 text-right font-semibold">{formatCurrency(item.subtotal)}</td>
      </tr>
    </>
  );
}

function DesignThumb({ logoId }: { logoId: string }) {
  const { url } = useLogoPrimaryImage(logoId);

  if (!url) return null;

  return (
    <img
      src={url}
      alt=""
      className="h-12 w-12 shrink-0 rounded border border-slate-200 object-contain"
    />
  );
}
