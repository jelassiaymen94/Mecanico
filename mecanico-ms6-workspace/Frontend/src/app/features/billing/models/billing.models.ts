export type InvoiceStatus = 'DRAFT' | 'PENDING' | 'ISSUED' | 'PAID' | 'CANCELLED' | 'REFUNDED';
export type ServiceType = 'TOW' | 'MECHANIC' | 'FUEL' | 'EV_CHARGING' | 'PARKING';
export type Urgency = 'LOW' | 'MEDIUM' | 'HIGH';
export type PlanType = 'FREE' | 'SILVER' | 'GOLD';
export type UserType = 'CLIENT' | 'PROVIDER';
export type SubscriptionStatus = 'ACTIVE' | 'EXPIRED' | 'CANCELLED';

export interface QuoteRequest {
  requestId: number;
  providerId: number;
  serviceType: ServiceType;
  distanceKm: number;
  urgency: Urgency;
  basePrice: number;
  promoCode?: string;
}

export interface Quote {
  id: number;
  requestId: number;
  providerId: number;
  serviceType: ServiceType;
  distanceKm: number;
  urgency: Urgency;
  basePrice: number;
  distancePrice: number;
  urgencySurcharge: number;
  estimatedTotal: number;
  promoCode?: string;
  promoDiscount?: number;
  validUntil: string;
  createdAt: string;
}

export type QuoteResponse = Quote;

export interface InvoiceRequest {
  requestId: number;
  providerId: number;
  driverId: number;
  quoteId?: number;
  subtotal?: number;
  commissionRate?: number;
}

export interface Invoice {
  id: number;
  requestId: number;
  providerId: number;
  driverId: number;
  quote?: Quote;
  subtotal: number;
  discountAmount: number;
  discountPercent: number;
  commissionRate: number;
  commissionAmount: number;
  providerPayout: number;
  total: number;
  status: InvoiceStatus;
  paidAt?: string;
  createdAt: string;
}

export type InvoiceResponse = Invoice;

export interface ProviderRevenue {
  providerId: number;
  grossVolume: number;
  totalCommissions: number;
  netPayout: number;
  paidInvoicesCount: number;
  paidInvoices: Invoice[];
}

export type ProviderRevenueResponse = ProviderRevenue;

export interface SubscriptionRequest {
  userId: number;
  userType?: UserType;
  plan: PlanType;
  monthlyFee?: number;
  autoRenew?: boolean;
}

export interface Subscription {
  id: number;
  userId: number;
  userType: UserType;
  plan: PlanType;
  monthlyFee: number;
  startDate: string;
  endDate: string;
  status: SubscriptionStatus;
  autoRenew: boolean;
  discountPercent: number;
}

export type SubscriptionResponse = Subscription;

export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export interface BillingStats {
  totalInvoices: number;
  pendingCount: number;
  paidCount: number;
  refundedCount: number;
  cancelledCount: number;
  totalGrossVolume: number;
  totalPlatformCommission: number;
  totalProviderPayout: number;
}
