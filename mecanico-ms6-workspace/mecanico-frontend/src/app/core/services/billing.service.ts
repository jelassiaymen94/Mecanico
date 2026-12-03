import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  BillingStatsResponse,
  InvoiceRequest,
  InvoiceResponse,
  PageResponse,
  ProviderRevenueResponse,
  QuoteRequest,
  QuoteResponse,
  SubscriptionRequest,
  SubscriptionResponse
} from '../models/billing.models';

@Injectable({
  providedIn: 'root'
})
export class BillingApiService {
  private readonly http = inject(HttpClient);
  // Routed via Spring Cloud API Gateway (Port 8080) -> lb://billing-service
  private readonly baseUrl = 'http://localhost:8080/billing';

  // Quotes
  calculateQuote(request: QuoteRequest): Observable<QuoteResponse> {
    return this.http.post<QuoteResponse>(`${this.baseUrl}/quote`, request);
  }

  getAllQuotes(): Observable<QuoteResponse[]> {
    return this.http.get<QuoteResponse[]>(`${this.baseUrl}/quotes`);
  }

  getQuoteById(id: number): Observable<QuoteResponse> {
    return this.http.get<QuoteResponse>(`${this.baseUrl}/quotes/${id}`);
  }

  // Invoices
  generateInvoice(request: InvoiceRequest): Observable<InvoiceResponse> {
    return this.http.post<InvoiceResponse>(`${this.baseUrl}/invoices`, request);
  }

  getAllInvoices(): Observable<InvoiceResponse[]> {
    return this.http.get<InvoiceResponse[]>(`${this.baseUrl}/invoices`);
  }

  getInvoiceById(id: number): Observable<InvoiceResponse> {
    return this.http.get<InvoiceResponse>(`${this.baseUrl}/invoices/${id}`);
  }

  getClientInvoices(clientId: number): Observable<InvoiceResponse[]> {
    return this.http.get<InvoiceResponse[]>(`${this.baseUrl}/invoices/client/${clientId}`);
  }

  searchInvoices(filters: {
    keyword?: string;
    status?: string;
    minTotal?: number;
    maxTotal?: number;
    driverId?: number;
    page?: number;
    size?: number;
    sort?: string;
  }): Observable<PageResponse<InvoiceResponse>> {
    let params = new HttpParams();
    if (filters.keyword && filters.keyword.trim() !== '') {
      params = params.set('keyword', filters.keyword.trim());
    }
    if (filters.status && filters.status !== 'ALL') {
      params = params.set('status', filters.status);
    }
    if (filters.minTotal !== undefined && filters.minTotal !== null) {
      params = params.set('minTotal', String(filters.minTotal));
    }
    if (filters.maxTotal !== undefined && filters.maxTotal !== null) {
      params = params.set('maxTotal', String(filters.maxTotal));
    }
    if (filters.driverId !== undefined && filters.driverId !== null) {
      params = params.set('driverId', String(filters.driverId));
    }
    params = params.set('page', String(filters.page ?? 0));
    params = params.set('size', String(filters.size ?? 10));
    if (filters.sort) {
      params = params.set('sort', filters.sort);
    }
    return this.http.get<PageResponse<InvoiceResponse>>(`${this.baseUrl}/invoices/search`, { params });
  }

  downloadInvoicePdf(id: number): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/invoices/${id}/pdf`, { responseType: 'blob' });
  }

  triggerPdfDownload(id: number): void {
    this.downloadInvoicePdf(id).subscribe({
      next: (blob) => {
        const ref = `FAC-2026-${String(id).padStart(3, '0')}`;
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${ref}.pdf`;
        a.click();
        window.URL.revokeObjectURL(url);
      }
    });
  }

  // State Machine Transitions
  payInvoice(id: number): Observable<InvoiceResponse> {
    return this.http.put<InvoiceResponse>(`${this.baseUrl}/invoices/${id}/pay`, {});
  }

  refundInvoice(id: number): Observable<InvoiceResponse> {
    return this.http.post<InvoiceResponse>(`${this.baseUrl}/invoices/${id}/refund`, {});
  }

  cancelInvoice(id: number): Observable<InvoiceResponse> {
    return this.http.put<InvoiceResponse>(`${this.baseUrl}/invoices/${id}/cancel`, {});
  }

  // Provider Financials & Commissions
  getProviderRevenue(providerId: number): Observable<ProviderRevenueResponse> {
    return this.http.get<ProviderRevenueResponse>(`${this.baseUrl}/revenue/${providerId}`);
  }

  getBillingStats(): Observable<BillingStatsResponse> {
    return this.http.get<BillingStatsResponse>(`${this.baseUrl}/stats`);
  }

  // Subscriptions
  createSubscription(request: SubscriptionRequest): Observable<SubscriptionResponse> {
    return this.http.post<SubscriptionResponse>(`${this.baseUrl}/subscriptions`, request);
  }

  getActiveSubscription(userId: number): Observable<SubscriptionResponse> {
    return this.http.get<SubscriptionResponse>(`${this.baseUrl}/subscriptions/user/${userId}`);
  }
}
