import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  BillingPageResponse,
  BillingStatsResponse,
  InvoiceRequest,
  InvoiceResponse,
  ProviderRevenueResponse,
  QuoteRequest,
  QuoteResponse,
  SubscriptionRequest,
  SubscriptionResponse,
} from '../models/billing.model';

@Injectable({ providedIn: 'root' })
export class BillingService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/billing`;

  calculateQuote(request: QuoteRequest): Observable<QuoteResponse> {
    return this.http.post<QuoteResponse>(`${this.baseUrl}/quote`, request);
  }

  getAllQuotes(): Observable<QuoteResponse[]> {
    return this.http.get<QuoteResponse[]>(`${this.baseUrl}/quotes`);
  }

  generateInvoice(request: InvoiceRequest): Observable<InvoiceResponse> {
    return this.http.post<InvoiceResponse>(`${this.baseUrl}/invoices`, request);
  }

  getAllInvoices(): Observable<InvoiceResponse[]> {
    return this.http.get<InvoiceResponse[]>(`${this.baseUrl}/invoices`);
  }

  searchInvoices(filters: {
    keyword?: string;
    status?: string;
    driverId?: number;
    page?: number;
    size?: number;
  }): Observable<BillingPageResponse<InvoiceResponse>> {
    let params = new HttpParams()
      .set('page', String(filters.page ?? 0))
      .set('size', String(filters.size ?? 20));
    if (filters.keyword?.trim()) {
      params = params.set('keyword', filters.keyword.trim());
    }
    if (filters.status && filters.status !== 'ALL') {
      params = params.set('status', filters.status);
    }
    if (filters.driverId !== undefined && filters.driverId !== null) {
      params = params.set('driverId', String(filters.driverId));
    }
    return this.http.get<BillingPageResponse<InvoiceResponse>>(`${this.baseUrl}/invoices/search`, {
      params,
    });
  }

  downloadInvoicePdf(id: number): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/invoices/${id}/pdf`, { responseType: 'blob' });
  }

  payInvoice(id: number): Observable<InvoiceResponse> {
    return this.http.put<InvoiceResponse>(`${this.baseUrl}/invoices/${id}/pay`, {});
  }

  refundInvoice(id: number): Observable<InvoiceResponse> {
    return this.http.post<InvoiceResponse>(`${this.baseUrl}/invoices/${id}/refund`, {});
  }

  cancelInvoice(id: number): Observable<InvoiceResponse> {
    return this.http.put<InvoiceResponse>(`${this.baseUrl}/invoices/${id}/cancel`, {});
  }

  getProviderRevenue(providerId: number): Observable<ProviderRevenueResponse> {
    return this.http.get<ProviderRevenueResponse>(`${this.baseUrl}/revenue/${providerId}`);
  }

  getBillingStats(): Observable<BillingStatsResponse> {
    return this.http.get<BillingStatsResponse>(`${this.baseUrl}/stats`);
  }

  createSubscription(request: SubscriptionRequest): Observable<SubscriptionResponse> {
    return this.http.post<SubscriptionResponse>(`${this.baseUrl}/subscriptions`, request);
  }

  getActiveSubscription(userId: number): Observable<SubscriptionResponse> {
    return this.http.get<SubscriptionResponse>(`${this.baseUrl}/subscriptions/user/${userId}`);
  }
}
