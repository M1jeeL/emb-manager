import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { billingApi } from "../api/billing.api";
import type { IssueTaxDocumentPayload } from "../types";
import { orderKeys } from "./useOrders";

export const billingKeys = {
  all: ["billing"] as const,
  pending: (month?: string) => [...billingKeys.all, "pending", month ?? "all"] as const,
  selection: (orderIds: string[]) => [...billingKeys.all, "selection", orderIds.join(",")] as const,
  documents: () => [...billingKeys.all, "documents"] as const,
};

export function useBillingPending(month?: string) {
  return useQuery({
    queryKey: billingKeys.pending(month),
    queryFn: () => billingApi.pending(month),
    placeholderData: keepPreviousData,
  });
}

export function useBillingSelection(orderIds: string[]) {
  return useQuery({
    queryKey: billingKeys.selection(orderIds),
    queryFn: () => billingApi.selection(orderIds),
    enabled: orderIds.length > 0,
    placeholderData: keepPreviousData,
  });
}

export function useBillingDocuments() {
  return useQuery({
    queryKey: billingKeys.documents(),
    queryFn: () => billingApi.documents(40),
  });
}

function useInvalidateBilling() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: billingKeys.all });
    queryClient.invalidateQueries({ queryKey: orderKeys.all });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };
}

export function useIssueTaxDocument() {
  const invalidate = useInvalidateBilling();
  return useMutation({
    mutationFn: (payload: IssueTaxDocumentPayload) => billingApi.issue(payload),
    onSuccess: invalidate,
  });
}

export function useVoidTaxDocument() {
  const invalidate = useInvalidateBilling();
  return useMutation({
    mutationFn: (orderIds: string[]) => billingApi.voidDocument(orderIds),
    onSuccess: invalidate,
  });
}
