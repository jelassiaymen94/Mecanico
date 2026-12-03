import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, catchError, throwError } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ToastService } from '../../../core/services/toast.service';
import { extractHttpErrorMessage } from '../../../core/utils/http-error';
import {
  BillingStats,
  Invoice,
  InvoiceRequest,
  PageResponse,
  ProviderRevenue,
  Quote,
  QuoteRequest,
  Subscription,
  SubscriptionRequest
} from '../models/billing.models';

@Injectable({
  providedIn: 'root'
})
export class BillingApiService {
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly baseUrl = `${environment.apiUrl}/billing`;

  // Quotes
  calculateQuote(request: QuoteRequest): Observable<Quote> {
    return this.http.post<Quote>(`${this.baseUrl}/quote`, request).pipe(
      catchError(err => this.handleError('Erreur calcul de devis', err))
    );
  }

  getAllQuotes(): Observable<Quote[]> {
    return this.http.get<Quote[]>(`${this.baseUrl}/quotes`).pipe(
      catchError(err => this.handleError('Erreur chargement devis', err))
    );
  }

  getQuoteById(id: number): Observable<Quote> {
    return this.http.get<Quote>(`${this.baseUrl}/quotes/${id}`).pipe(
      catchError(err => this.handleError('Devis introuvable', err))
    );
  }

  // Invoices
  generateInvoice(request: InvoiceRequest): Observable<Invoice> {
    return this.http.post<Invoice>(`${this.baseUrl}/invoices`, request).pipe(
      catchError(err => this.handleError('Erreur création facture', err))
    );
  }

  getAllInvoices(): Observable<Invoice[]> {
    return this.http.get<Invoice[]>(`${this.baseUrl}/invoices`).pipe(
      catchError(err => this.handleError('Erreur chargement factures', err))
    );
  }

  getClientInvoices(clientId: number): Observable<Invoice[]> {
    return this.http.get<Invoice[]>(`${this.baseUrl}/invoices/client/${clientId}`).pipe(
      catchError(err => this.handleError('Erreur chargement factures client', err))
    );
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
  }): Observable<PageResponse<Invoice>> {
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
    return this.http.get<PageResponse<Invoice>>(`${this.baseUrl}/invoices/search`, { params }).pipe(
      catchError(err => this.handleError('Erreur recherche factures', err))
    );
  }

  downloadInvoicePdf(id: number): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/invoices/${id}/pdf`, { responseType: 'blob' }).pipe(
      catchError(err => this.handleError('Erreur téléchargement PDF', err))
    );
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
  payInvoice(id: number): Observable<Invoice> {
    return this.http.put<Invoice>(`${this.baseUrl}/invoices/${id}/pay`, {}).pipe(
      catchError(err => this.handleError('Paiement refusé', err))
    );
  }

  refundInvoice(id: number): Observable<Invoice> {
    return this.http.post<Invoice>(`${this.baseUrl}/invoices/${id}/refund`, {}).pipe(
      catchError(err => this.handleError('Remboursement refusé', err))
    );
  }

  cancelInvoice(id: number): Observable<Invoice> {
    return this.http.put<Invoice>(`${this.baseUrl}/invoices/${id}/cancel`, {}).pipe(
      catchError(err => this.handleError('Annulation refusée', err))
    );
  }

  // Provider Financials & Stats
  getProviderRevenue(providerId: number): Observable<ProviderRevenue> {
    return this.http.get<ProviderRevenue>(`${this.baseUrl}/revenue/${providerId}`).pipe(
      catchError(err => this.handleError('Erreur calcul revenus', err))
    );
  }

  getBillingStats(): Observable<BillingStats> {
    return this.http.get<BillingStats>(`${this.baseUrl}/stats`).pipe(
      catchError(err => this.handleError('Erreur statistiques', err))
    );
  }

  // Subscriptions
  createSubscription(request: SubscriptionRequest): Observable<Subscription> {
    return this.http.post<Subscription>(`${this.baseUrl}/subscriptions`, request).pipe(
      catchError(err => this.handleError('Erreur abonnement', err))
    );
  }

  getActiveSubscription(userId: number): Observable<Subscription> {
    return this.http.get<Subscription>(`${this.baseUrl}/subscriptions/user/${userId}`).pipe(
      catchError(err => this.handleError('Erreur abonnement actif', err))
    );
  }

  private handleError(title: string, err: any) {
    this.toast.error(title, extractHttpErrorMessage(err));
    return throwError(() => err);
  }
}
