import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { HubAuthService } from '../hub-auth.service';
import {
  OpenStatusResponse,
  ProviderAvailabilitySlot,
  ProviderCatalogItem,
  ProviderServiceOffering,
  ProviderServiceType,
  ProviderStatus,
  ProviderType,
} from '../models/provider.model';

export interface ProviderQuote {
  offerId: number;
  providerId: number;
  name: string;
  serviceType: ProviderServiceType;
  distanceKm: number;
  distanceType: 'ROAD' | 'STRAIGHT_LINE';
  travelTimeMinutes: number | null;
  basePrice: number;
  pricePerKm: number;
  total: number;
}

export interface InterventionWeather {
  status: 'AVAILABLE' | 'OUTSIDE_FORECAST' | 'UNAVAILABLE';
  forecastAt: string;
  condition: string | null;
  temperatureCelsius: number | null;
  precipitationProbability: number | null;
}

@Injectable({ providedIn: 'root' })
export class ProviderCatalogService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(HubAuthService);
  private readonly baseUrl = `${environment.apiBaseUrl}/api`;

  private writeHeaders(): HttpHeaders {
    const token = this.auth.token();
    return token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders();
  }

  quotes(service: string, at: string, lat: number, lng: number, radiusKm: number) {
    return this.http.get<ProviderQuote[]>(`${this.baseUrl}/providers/quotes`, { params: {service, at, lat, lng, radiusKm} });
  }

  weather(at: string, lat: number, lng: number): Observable<InterventionWeather> {
    return this.http.get<InterventionWeather>(`${this.baseUrl}/providers/weather`, { params: { at, lat, lng } });
  }

  closure(id: number, date: string, closed: boolean) {
    return this.http.put<void>(`${this.baseUrl}/providers/${id}/closures/${date}`, null, { params: {closed}, headers: this.writeHeaders() });
  }

  saveOffer(offer: ProviderServiceOffering) {
    return this.http.put<ProviderServiceOffering>(`${this.baseUrl}/services/${offer.id}`, offer, { headers: this.writeHeaders() });
  }

  saveHours(slot: ProviderAvailabilitySlot) {
    return this.http.put<ProviderAvailabilitySlot>(`${this.baseUrl}/availability/${slot.id}`, slot, { headers: this.writeHeaders() });
  }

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
    return this.http.post<ProviderCatalogItem>(`${this.baseUrl}/providers`, payload, { headers: this.writeHeaders() });
  }

  toggleAvailability(id: number, available: boolean): Observable<ProviderCatalogItem> {
    return this.http.patch<ProviderCatalogItem>(
      `${this.baseUrl}/providers/${id}/availability?available=${available}`,
      {},
      { headers: this.writeHeaders() },
    );
  }

  updateStatus(id: number, status: ProviderStatus): Observable<ProviderCatalogItem> {
    return this.http.patch<ProviderCatalogItem>(
      `${this.baseUrl}/providers/${id}/status?status=${status}`,
      {},
      { headers: this.writeHeaders() },
    );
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
      { headers: this.writeHeaders() },
    );
  }

  getAvailability(providerId: number): Observable<ProviderAvailabilitySlot[]> {
    return this.http.get<ProviderAvailabilitySlot[]>(
      `${this.baseUrl}/providers/${providerId}/availability`,
    );
  }
}
