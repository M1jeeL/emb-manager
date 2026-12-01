import { apiRequest } from "./client";

import type {
  ChangeOrderStatusPayload,
  CreateOrderPayload,
  OrderDetail,
  OrderFilters,
  OrderListResponse,
  UpdateOrderPayload,
  UpdateOrderItemsPayload,
  UpdateTaxDocumentPayload,
  OrderStatusCounts,
} from "../types";

function buildQueryString(filters: OrderFilters = {}) {
  const params = new URLSearchParams();

  if (filters.page) {
    params.set("page", String(filters.page));
  }

  if (filters.limit) {
    params.set("limit", String(filters.limit));
  }

  if (filters.orderNumber) {
    params.set("orderNumber", String(filters.orderNumber));
  }

  if (filters.customerId) {
    params.set("customerId", filters.customerId);
  }

  if (filters.status) {
    params.set("status", filters.status);
  }

  if (filters.paymentStatus) {
    params.set("paymentStatus", filters.paymentStatus);
  }

  if (filters.orderedFrom) {
    params.set("orderedFrom", filters.orderedFrom);
  }

  if (filters.orderedTo) {
    params.set("orderedTo", filters.orderedTo);
  }

  if (filters.promisedFrom) {
    params.set("promisedFrom", filters.promisedFrom);
  }

  if (filters.promisedTo) {
    params.set("promisedTo", filters.promisedTo);
  }

  if (filters.taxDocumentType) {
    params.set("taxDocumentType", filters.taxDocumentType);
  }

  if (filters.taxPending) {
    params.set("taxPending", "true");
  }

  if (filters.deadline) {
    params.set("deadline", filters.deadline);
  }

  if (filters.search?.trim()) {
    params.set("search", filters.search.trim());
  }

  if (filters.statusGroup) {
    params.set("statusGroup", filters.statusGroup);
  }

  if (filters.missingDetail) {
    params.set("missingDetail", "true");
  }

  if (filters.noDate) {
    params.set("noDate", "true");
  }

  const query = params.toString();

  return query ? `?${query}` : "";
}

export const ordersApi = {
  /* ============================================================
   * FIND ALL
   * ============================================================ */

  findAll(filters: OrderFilters = {}) {
    return apiRequest<OrderListResponse>(`/orders${buildQueryString(filters)}`);
  },

  /* ============================================================
   * COUNTS
   * ============================================================ */

  counts() {
    return apiRequest<OrderStatusCounts>("/orders/counts");
  },

  /* ============================================================
   * FIND ONE
   * ============================================================ */

  findOne(id: string) {
    return apiRequest<OrderDetail>(`/orders/${id}`);
  },

  /* ============================================================
   * CREATE
   * ============================================================ */

  create(payload: CreateOrderPayload) {
    return apiRequest<OrderDetail>("/orders", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  /* ============================================================
   * UPDATE
   * ============================================================ */

  update(id: string, payload: UpdateOrderPayload) {
    return apiRequest<OrderDetail>(`/orders/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  /* ============================================================
   * UPDATE ITEMS
   * ============================================================ */

  updateItems(id: string, payload: UpdateOrderItemsPayload) {
    return apiRequest<OrderDetail>(`/orders/${id}/items`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  /* ============================================================
   * TAX DOCUMENT
   * ============================================================ */

  updateTaxDocument(id: string, payload: UpdateTaxDocumentPayload) {
    return apiRequest<OrderDetail>(`/orders/${id}/tax-document`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  /* ============================================================
   * DELETE
   * ============================================================ */

  remove(id: string) {
    return apiRequest<{ id: string; orderNumber: number; deleted: true }>(`/orders/${id}`, {
      method: "DELETE",
    });
  },

  /* ============================================================
   * DUPLICATE
   * ============================================================ */

  duplicate(id: string) {
    return apiRequest<OrderDetail>(`/orders/${id}/duplicate`, {
      method: "POST",
    });
  },

  /* ============================================================
   * CHANGE STATUS
   * ============================================================ */

  changeStatus(id: string, payload: ChangeOrderStatusPayload) {
    return apiRequest<OrderDetail>(`/orders/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
};
