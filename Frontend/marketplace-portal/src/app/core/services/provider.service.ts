import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  OpenStatusResponse,
  ProviderAvailabilitySlot,
  ProviderCatalogItem,
  ProviderServiceOffering,
  ProviderStatus,
  ProviderType,
} from '../models/provider.model';

@Injectable({ providedIn: 'root' })
export class ProviderCatalogService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/api`;

  getProviders(filters?: {
    type?: ProviderType | '';
    city?: string;
    available?: boolean;
    query?: string;
  }): Observable<ProviderCatalogItem[]> {
    let params = new HttpParams();
    if (filters?.type) params = params.set('type', filters.type);
    if (filters?.city?.trim()) params = params.set('city', filters.city.trim());
    if (filters?.available !== undefined) params = params.set('available', String(filters.available));
    if (filters?.query?.trim()) params = params.set('query', filters.query.trim());
    return this.http.get<ProviderCatalogItem[]>(`${this.baseUrl}/providers`, { params });
  }

  getProviderById(id: number): Observable<ProviderCatalogItem> {
    return this.http.get<ProviderCatalogItem>(`${this.baseUrl}/providers/${id}`);
  }

  isOpenNow(id: number): Observable<OpenStatusResponse> {
    return this.http.get<OpenStatusResponse>(`${this.baseUrl}/providers/${id}/is-open-now`);
  }

  createProvider(payload: ProviderCatalogItem): Observable<ProviderCatalogItem> {
    return this.http.post<ProviderCatalogItem>(`${this.baseUrl}/providers`, payload);
  }

  toggleAvailability(id: number, available: boolean): Observable<ProviderCatalogItem> {
    return this.http.patch<ProviderCatalogItem>(
      `${this.baseUrl}/providers/${id}/availability?available=${available}`,
      {},
    );
  }

  updateStatus(id: number, status: ProviderStatus): Observable<ProviderCatalogItem> {
    return this.http.patch<ProviderCatalogItem>(
      `${this.baseUrl}/providers/${id}/status?status=${status}`,
      {},
    );
  }

  rateProvider(id: number, rating: number): Observable<ProviderCatalogItem> {
    return this.http.post<ProviderCatalogItem>(`${this.baseUrl}/providers/${id}/rating`, {
      rating,
    });
  }

  getServices(providerId: number): Observable<ProviderServiceOffering[]> {
    return this.http.get<ProviderServiceOffering[]>(
      `${this.baseUrl}/providers/${providerId}/services`,
    );
  }

  addService(
    providerId: number,
    payload: ProviderServiceOffering,
  ): Observable<ProviderServiceOffering> {
    return this.http.post<ProviderServiceOffering>(
      `${this.baseUrl}/providers/${providerId}/services`,
      payload,
    );
  }

  getAvailability(providerId: number): Observable<ProviderAvailabilitySlot[]> {
    return this.http.get<ProviderAvailabilitySlot[]>(
      `${this.baseUrl}/providers/${providerId}/availability`,
    );
  }
}
