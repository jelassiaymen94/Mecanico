import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface AdminAvailabilitySlot {
  id?: number;
  dayOfWeek: number;
  openTime?: string;
  closeTime?: string;
  available24h?: boolean;
}

export interface AdminServiceOffering {
  id?: number;
  providerId?: number;
  serviceType: string;
  basePrice?: number;
  pricePerKm?: number;
  estimatedDuration?: number;
  active?: boolean;
}

export interface AdminProvider {
  id: number;
  userId?: string;
  name: string;
  type: 'MECHANIC' | 'TOWING' | 'FUEL' | 'EV_CHARGING' | 'PARKING';
  description?: string;
  phone?: string;
  email?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  city?: string;
  status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
  available: boolean;
  price?: number;
  ratingAvg?: number;
  ratingCount?: number;
  services?: AdminServiceOffering[];
  availabilitySlots?: AdminAvailabilitySlot[];
}

export interface AdminInvoice {
  id: number;
  requestId: number;
  providerId: number;
  driverId: number;
  subtotal: number;
  discountAmount: number;
  discountPercent: number;
  commissionAmount: number;
  providerPayout: number;
  total: number;
  status: string;
  createdAt: string;
}

export interface AdminBillingStats {
  totalInvoices: number;
  pendingCount: number;
  paidCount: number;
  refundedCount: number;
  cancelledCount: number;
  totalGrossVolume: number;
  totalPlatformCommission: number;
  totalProviderPayout: number;
}

export interface AdminVehicle {
  id: number;
  brandName: string;
  modelName: string;
  vin: string;
  plate: string;
  year: number;
  fuelType: string;
  mileage: number;
  status: string;
  healthScore: number;
  healthGrade: string;
}

export interface AdminListing {
  id: number;
  sellerId: string;
  title: string;
  category: string;
  brand?: string;
  condition: string;
  price: number;
  quantity: number;
  city: string;
  status: string;
  createdAt: string;
}

export interface AdminServiceRequest {
  id: number;
  customerId: string;
  vehicleId: number;
  providerId?: number;
  title: string;
  category: string;
  status: string;
  priority: string;
  city?: string;
  createdAt: string;
}

export type AdminReviewStatus = 'PENDING' | 'PUBLISHED' | 'FLAGGED' | 'REMOVED' | 'REJECTED';

export interface AdminReviewReply {
  id: string;
  reviewId: string;
  providerId: number;
  message: string;
  repliedAt: string;
  updatedAt: string;
}

export interface AdminReview {
  id: string;
  requestId: number;
  customerId: number;
  providerId: number;
  stars: number;
  comment: string | null;
  source: 'CLIENT' | 'PROVIDER';
  status: AdminReviewStatus;
  flagReason: string | null;
  moderationComment: string | null;
  createdAt: string;
  updatedAt: string;
  reply: AdminReviewReply | null;
}

export interface AdminReviewStats {
  total: number;
  byStatus: Record<string, number>;
  averageStars: number;
}

export interface AdminReviewPage {
  content: AdminReview[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

@Injectable({ providedIn: 'root' })
export class AdminPlatformApi {
  private readonly http = inject(HttpClient);
  private readonly gateway = environment.apiBaseUrl.replace(/\/api\/?$/, '');

  // Providers (MS4)
  listProviders(filters?: { type?: string; city?: string; query?: string }): Observable<AdminProvider[]> {
    let params = new HttpParams();
    if (filters?.type) params = params.set('type', filters.type);
    if (filters?.city?.trim()) params = params.set('city', filters.city.trim());
    if (filters?.query?.trim()) params = params.set('query', filters.query.trim());
    return this.http.get<AdminProvider[]>(`${this.gateway}/api/providers`, { params });
  }

  createProvider(payload: Partial<AdminProvider>): Observable<AdminProvider> {
    return this.http.post<AdminProvider>(`${this.gateway}/api/providers`, payload);
  }

  updateProvider(id: number, payload: Partial<AdminProvider>): Observable<AdminProvider> {
    return this.http.put<AdminProvider>(`${this.gateway}/api/providers/${id}`, payload);
  }

  setWeeklyAvailability(id: number, slots: AdminAvailabilitySlot[]): Observable<AdminAvailabilitySlot[]> {
    return this.http.put<AdminAvailabilitySlot[]>(
      `${this.gateway}/api/providers/${id}/availability/weekly`,
      slots,
    );
  }

  getProviderServices(id: number): Observable<AdminServiceOffering[]> {
    return this.http.get<AdminServiceOffering[]>(`${this.gateway}/api/providers/${id}/services`);
  }

  addProviderService(id: number, payload: AdminServiceOffering): Observable<AdminServiceOffering> {
    return this.http.post<AdminServiceOffering>(
      `${this.gateway}/api/providers/${id}/services`,
      payload,
    );
  }

  updateProviderService(serviceId: number, payload: AdminServiceOffering): Observable<AdminServiceOffering> {
    return this.http.put<AdminServiceOffering>(`${this.gateway}/api/services/${serviceId}`, payload);
  }

  deleteProviderService(serviceId: number): Observable<void> {
    return this.http.delete<void>(`${this.gateway}/api/services/${serviceId}`);
  }

  toggleProviderAvailability(id: number, available: boolean): Observable<AdminProvider> {
    return this.http.patch<AdminProvider>(
      `${this.gateway}/api/providers/${id}/availability?available=${available}`,
      {},
    );
  }

  updateProviderStatus(id: number, status: string): Observable<AdminProvider> {
    return this.http.patch<AdminProvider>(
      `${this.gateway}/api/providers/${id}/status?status=${status}`,
      {},
    );
  }

  deleteProvider(id: number): Observable<void> {
    return this.http.delete<void>(`${this.gateway}/api/providers/${id}`);
  }

  // Billing (MS6)
  getBillingStats(): Observable<AdminBillingStats> {
    return this.http.get<AdminBillingStats>(`${this.gateway}/billing/stats`);
  }

  searchInvoices(keyword?: string, status?: string): Observable<{ content: AdminInvoice[]; totalElements: number }> {
    let params = new HttpParams().set('page', '0').set('size', '50');
    if (keyword?.trim()) params = params.set('keyword', keyword.trim());
    if (status && status !== 'ALL') params = params.set('status', status);
    return this.http.get<{ content: AdminInvoice[]; totalElements: number }>(
      `${this.gateway}/billing/invoices/search`,
      { params },
    );
  }

  payInvoice(id: number, redeemPoints?: number): Observable<AdminInvoice> {
    let params = new HttpParams();
    if (redeemPoints && redeemPoints > 0) {
      params = params.set('redeemPoints', String(Math.floor(redeemPoints)));
    }
    return this.http.put<AdminInvoice>(`${this.gateway}/billing/invoices/${id}/pay`, {}, { params });
  }

  getClientInvoices(clientId: number): Observable<AdminInvoice[]> {
    return this.http.get<AdminInvoice[]>(`${this.gateway}/billing/invoices/client/${clientId}`);
  }

  refundInvoice(id: number): Observable<AdminInvoice> {
    return this.http.post<AdminInvoice>(`${this.gateway}/billing/invoices/${id}/refund`, {});
  }

  cancelInvoice(id: number): Observable<AdminInvoice> {
    return this.http.put<AdminInvoice>(`${this.gateway}/billing/invoices/${id}/cancel`, {});
  }

  downloadInvoicePdf(id: number): Observable<Blob> {
    return this.http.get(`${this.gateway}/billing/invoices/${id}/pdf`, { responseType: 'blob' });
  }

  exportProviderRevenueCsv(providerId: number): Observable<Blob> {
    return this.http.get(`${this.gateway}/billing/revenue/${providerId}/export`, { responseType: 'blob' });
  }

  createQuote(payload: {
    requestId: number;
    providerId: number;
    serviceType: string;
    distanceKm: number;
    urgency: string;
    basePrice: number;
    promoCode?: string;
  }): Observable<{ id: number; estimatedTotal: number }> {
    return this.http.post<{ id: number; estimatedTotal: number }>(
      `${this.gateway}/billing/quote`,
      payload,
    );
  }

  createInvoice(payload: {
    requestId: number;
    providerId: number;
    driverId: number;
    quoteId?: number;
    subtotal?: number;
    commissionRate?: number;
    redeemPoints?: number;
  }): Observable<AdminInvoice> {
    return this.http.post<AdminInvoice>(`${this.gateway}/billing/invoices`, payload);
  }

  getActiveSubscription(
    userId: number,
  ): Observable<{
    id: number;
    userId: number;
    plan: 'FREE' | 'SILVER' | 'GOLD';
    discountPercent: number;
    monthlyFee: number;
    originalFee?: number;
    pointsRedeemed?: number;
    pointsDiscount?: number;
    finalAmount?: number;
    remainingPoints?: number;
    paymentMethod?: string;
    cardLast4?: string;
    startDate?: string;
    endDate?: string;
    remainingDays?: number;
    loyaltyPoints?: number;
    reservedPoints?: number;
    availablePoints?: number;
  }> {
    return this.http.get<{
      id: number;
      userId: number;
      plan: 'FREE' | 'SILVER' | 'GOLD';
      discountPercent: number;
      monthlyFee: number;
      originalFee?: number;
      pointsRedeemed?: number;
      pointsDiscount?: number;
      finalAmount?: number;
      remainingPoints?: number;
      paymentMethod?: string;
      cardLast4?: string;
      startDate?: string;
      endDate?: string;
      remainingDays?: number;
      loyaltyPoints?: number;
      reservedPoints?: number;
      availablePoints?: number;
    }>(`${this.gateway}/billing/subscriptions/user/${userId}`);
  }

  createSubscription(payload: {
    userId: number;
    userType: 'CLIENT' | 'PROVIDER';
    plan: 'FREE' | 'SILVER' | 'GOLD';
    monthlyFee: number;
    autoRenew: boolean;
    redeemPoints?: number;
    paymentMethod?: string;
    cardLast4?: string;
  }): Observable<{
    id: number;
    userId: number;
    plan: 'FREE' | 'SILVER' | 'GOLD';
    discountPercent: number;
    monthlyFee: number;
    originalFee?: number;
    pointsRedeemed?: number;
    pointsDiscount?: number;
    finalAmount?: number;
    remainingPoints?: number;
    paymentMethod?: string;
    cardLast4?: string;
    startDate?: string;
    endDate?: string;
    remainingDays?: number;
    loyaltyPoints?: number;
    reservedPoints?: number;
    availablePoints?: number;
  }> {
    return this.http.post<{
      id: number;
      userId: number;
      plan: 'FREE' | 'SILVER' | 'GOLD';
      discountPercent: number;
      monthlyFee: number;
      originalFee?: number;
      pointsRedeemed?: number;
      pointsDiscount?: number;
      finalAmount?: number;
      remainingPoints?: number;
      paymentMethod?: string;
      cardLast4?: string;
      startDate?: string;
      endDate?: string;
      remainingDays?: number;
      loyaltyPoints?: number;
      reservedPoints?: number;
      availablePoints?: number;
    }>(`${this.gateway}/billing/subscriptions`, payload);
  }

  downloadSubscriptionReceiptPdf(id: number): Observable<Blob> {
    return this.http.get(`${this.gateway}/billing/subscriptions/${id}/pdf`, { responseType: 'blob' });
  }

  // Vehicles (MS1)
  listVehicles(search?: string, status?: string): Observable<{ content: AdminVehicle[]; totalElements: number }> {
    let params = new HttpParams().set('page', '0').set('size', '50');
    if (search?.trim()) params = params.set('search', search.trim());
    if (status) params = params.set('status', status);
    return this.http.get<{ content: AdminVehicle[]; totalElements: number }>(
      `${this.gateway}/api/vehicles`,
      { params },
    );
  }

  runVehicleReminderScan(): Observable<{ remindersCreated?: number; notificationsSent?: number }> {
    return this.http.post<{ remindersCreated?: number; notificationsSent?: number }>(
      `${this.gateway}/api/admin/scan`,
      {},
    );
  }

  deleteVehicle(id: number): Observable<void> {
    return this.http.delete<void>(`${this.gateway}/api/vehicles/${id}`);
  }

  // Marketplace (MS5)
  listListings(q?: string, category?: string, status?: string): Observable<{ content: AdminListing[]; totalElements: number }> {
    let params = new HttpParams().set('page', '0').set('size', '50');
    if (q?.trim()) params = params.set('q', q.trim());
    if (category) params = params.set('category', category);
    if (status) params = params.set('status', status);
    return this.http.get<{ content: AdminListing[]; totalElements: number }>(
      `${this.gateway}/api/v1/listings`,
      { params },
    );
  }

  verifyListing(id: number): Observable<AdminListing> {
    return this.http.patch<AdminListing>(`${this.gateway}/api/v1/listings/${id}/verify`, {});
  }

  rejectListing(id: number): Observable<AdminListing> {
    return this.http.patch<AdminListing>(`${this.gateway}/api/v1/listings/${id}/reject`, {});
  }

  deleteListing(id: number): Observable<void> {
    return this.http.delete<void>(`${this.gateway}/api/v1/listings/${id}`);
  }

  // Service Requests (MS2)
  listRequests(category?: string, status?: string): Observable<{ content: AdminServiceRequest[]; totalElements: number }> {
    let params = new HttpParams().set('page', '0').set('size', '50');
    if (category) params = params.set('category', category);
    if (status) params = params.set('status', status);
    return this.http.get<{ content: AdminServiceRequest[]; totalElements: number }>(
      `${this.gateway}/api/requests`,
      { params },
    );
  }

  changeRequestStatus(id: number, status: string): Observable<unknown> {
    return this.http.put(`${this.gateway}/api/requests/${id}/status?force=true`, {
      newStatus: status,
      changedBy: 'admin',
      comment: 'Updated from Admin Console',
    });
  }

  assignRequestProvider(id: number, providerId: number): Observable<unknown> {
    return this.http.put(`${this.gateway}/api/requests/${id}/assign/${providerId}`, {});
  }

  deleteRequest(id: number): Observable<void> {
    return this.http.delete<void>(`${this.gateway}/api/requests/${id}`);
  }

  // Reviews & Ratings (MS5)
  listReviews(status: AdminReviewStatus | '' = '', page = 0, size = 20): Observable<AdminReviewPage> {
    let params = new HttpParams()
      .set('page', String(page))
      .set('size', String(size))
      .set('sort', 'createdAt,desc');
    if (status) {
      params = params.set('status', status);
    }
    return this.http.get<AdminReviewPage>(`${this.gateway}/api/reviews`, { params });
  }

  getReviewStats(): Observable<AdminReviewStats> {
    return this.http.get<AdminReviewStats>(`${this.gateway}/api/reviews/stats`);
  }

  moderateReview(
    id: string,
    status: AdminReviewStatus,
    comment: string | null,
  ): Observable<AdminReview> {
    return this.http.put<AdminReview>(`${this.gateway}/api/reviews/${id}/status`, {
      status,
      comment,
    });
  }
}
