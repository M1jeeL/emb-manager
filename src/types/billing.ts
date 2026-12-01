import type { OrderStatus, PaymentStatus } from "./orders";

export type BillableDocumentType = "BOLETA" | "FACTURA";

export interface BillingCustomer {
  id: string;
  name: string;
  companyName: string | null;
  taxId: string | null;
  businessActivity: string | null;
  address: string | null;
  city: string | null;
  email: string | null;
  phone: string | null;
}

export interface BillingOrderItem {
  id: string;
  quantity: number;
  description: string | null;
  subtotal: string;
  garment: { name: string };
  logos: Array<{ logoName: string; quantity: number; unitPrice: string }>;
}

export interface BillingOrder {
  id: string;
  orderNumber: number;
  status: OrderStatus;
  orderedAt: string;
  deliveredAt: string | null;
  taxDocumentType: "NONE" | BillableDocumentType;
  subtotal: string;
  discount: string;
  taxAmount: string;
  total: string;
  paidAmount: string;
  paymentStatus: PaymentStatus;
  customerId: string;
  items: BillingOrderItem[];
  taxDocumentNumber?: string | null;
  taxDocumentIssuedAt?: string | null;
}

export interface BillingPendingGroup {
  customer: BillingCustomer;
  orders: BillingOrder[];
  total: string;
}

export interface BillingSelection {
  customer: BillingCustomer;
  orders: BillingOrder[];
}

export interface IssueTaxDocumentPayload {
  orderIds: string[];
  type: BillableDocumentType;
  number: string;
  issuedAt?: string;
}

export interface IssuedTaxDocument {
  type: BillableDocumentType;
  number: string;
  issuedAt: string;
  orderNumbers: number[];
  net: string;
  taxAmount: string;
  total: string;
}

export interface BillingDocument {
  key: string;
  type: BillableDocumentType;
  number: string | null;
  issuedAt: string;
  customer: { id: string; name: string; companyName: string | null; taxId: string | null };
  orders: Array<{ id: string; orderNumber: number }>;
  net: string;
  taxAmount: string;
  total: string;
}
