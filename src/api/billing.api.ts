import { apiRequest } from "./client";

import type {
  BillingDocument,
  BillingPendingGroup,
  BillingSelection,
  IssueTaxDocumentPayload,
  IssuedTaxDocument,
} from "../types";

export const billingApi = {
  pending(month?: string) {
    const query = month ? `?month=${encodeURIComponent(month)}` : "";
    return apiRequest<BillingPendingGroup[]>(`/billing/pending${query}`);
  },

  selection(orderIds: string[]) {
    return apiRequest<BillingSelection>(
      `/billing/selection?orderIds=${orderIds.map(encodeURIComponent).join(",")}`,
    );
  },

  documents(limit = 30) {
    return apiRequest<BillingDocument[]>(`/billing/documents?limit=${limit}`);
  },

  issue(payload: IssueTaxDocumentPayload) {
    return apiRequest<IssuedTaxDocument>("/billing/documents", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  voidDocument(orderIds: string[]) {
    return apiRequest<{ reopened: number }>("/billing/documents/void", {
      method: "POST",
      body: JSON.stringify({ orderIds }),
    });
  },
};
