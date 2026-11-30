export type CustomerStatus = "ACTIVE" | "INACTIVE";

export interface Customer {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  taxId: string | null;
  companyName: string | null;
  businessActivity?: string | null;
  address: string | null;
  city: string | null;
  status: CustomerStatus;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerListResponse {
  data: Customer[];

  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface CustomerFilters {
  page?: number;
  limit?: number;
  name?: string;
  companyName?: string;
  phone?: string;
  email?: string;
  taxId?: string;
  status?: CustomerStatus;
}

export interface CreateCustomerPayload {
  name: string;
  email?: string;
  phone?: string;
  taxId?: string;
  companyName?: string;
  businessActivity?: string;
  address?: string;
  city?: string;
  notes?: string;
}

export type UpdateCustomerPayload = Partial<CreateCustomerPayload>;

export interface CustomerOverviewLogo {
  id: string;
  name: string;
  description: string | null;
  status: "ACTIVE" | "ARCHIVED";
  currentPrice: string;
  updatedAt: string;
  versionsCount: number;
  timesOrdered: number;
  latestVersion: {
    id: string;
    version: number;
    stitchCount: number | null;
    widthMm: string | null;
    heightMm: string | null;
    previewFileId: string | null;
  } | null;
}

export interface CustomerOverview {
  customer: Customer;
  stats: {
    totalOrders: number;
    confirmedOrders: number;
    openQuotes: number;
    activeOrders: number;
    overdueOrders: number;
    ordersByStatus: Record<
      "QUOTE" | "PENDING" | "IN_PROGRESS" | "READY" | "DELIVERED" | "CANCELLED",
      number
    >;
    firstOrderAt: string | null;
    lastOrder: {
      id: string;
      orderNumber: number;
      orderedAt: string;
      status: string;
    } | null;
    billed?: string;
    paid?: string;
    balance?: string;
    quotesAmount?: string;
    averageTicket?: string;
  };
  logos: CustomerOverviewLogo[];
  topGarments: Array<{
    garmentId: string;
    name: string;
    quantity: number;
    lines: number;
  }>;
  recentPayments: Array<{
    id: string;
    amount: string;
    method: string;
    paidAt: string;
    reference: string | null;
    order: { id: string; orderNumber: number };
  }>;
  canSeeFinance: boolean;
}
