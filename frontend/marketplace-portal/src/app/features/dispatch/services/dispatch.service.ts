import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  DispatchProvider,
  DispatchRequest,
  GeoPoint,
  NearbyProviderApi,
  RoutePreviewApi,
  ServiceRequestApi,
  TrackingUpdateApi,
} from '../models/dispatch.models';

@Injectable({ providedIn: 'root' })
export class DispatchService {
  private readonly http = inject(HttpClient);
  private readonly providersUrl = `${environment.dispatchApiBaseUrl}/api/v1/providers`;
  private readonly serviceRequestsUrl = `${environment.dispatchApiBaseUrl}/api/v1/service-requests`;
  private readonly customerId = 'demo-customer';

  getNearbyProviders(pickup: GeoPoint): Observable<DispatchProvider[]> {
    const params = new HttpParams()
      .set('lat', String(pickup.lat))
      .set('lng', String(pickup.lng))
      .set('radiusKm', '20')
      .set('limit', '10');

    return this.http
      .get<NearbyProviderApi[]>(`${this.providersUrl}/nearby`, { params })
      .pipe(map((providers) => providers.map((provider) => this.toDispatchProvider(provider))));
  }

  getRoutePreview(providerId: number, target: GeoPoint): Observable<RoutePreviewApi> {
    const params = new HttpParams()
      .set('targetLat', String(target.lat))
      .set('targetLng', String(target.lng));

    return this.http.get<RoutePreviewApi>(`${this.providersUrl}/${providerId}/route-preview`, {
      params,
    });
  }

  createServiceRequest(request: DispatchRequest): Observable<ServiceRequestApi> {
    return this.http.post<ServiceRequestApi>(this.serviceRequestsUrl, {
      customerId: this.customerId,
      contactEmail: request.contactEmail.trim() || null,
      serviceType: request.serviceType,
      pickupLabel: request.pickup.label,
      pickupAddress: request.pickup.address,
      pickupLat: request.pickup.lat,
      pickupLng: request.pickup.lng,
      destination: request.destination || null,
      vehicle: request.vehicle || null,
      description: request.description,
    });
  }

  assignProvider(requestId: number, providerId: number): Observable<ServiceRequestApi> {
    return this.http.post<ServiceRequestApi>(`${this.serviceRequestsUrl}/${requestId}/assign`, {
      providerId,
    });
  }

  startServiceRequest(requestId: number): Observable<ServiceRequestApi> {
    return this.http.post<ServiceRequestApi>(`${this.serviceRequestsUrl}/${requestId}/start`, {});
  }

  cancelServiceRequest(requestId: number): Observable<ServiceRequestApi> {
    return this.http.post<ServiceRequestApi>(`${this.serviceRequestsUrl}/${requestId}/cancel`, {});
  }

  trackServiceRequest(requestId: number): Observable<TrackingUpdateApi> {
    return new Observable<TrackingUpdateApi>((observer) => {
      const source = new EventSource(`${this.serviceRequestsUrl}/${requestId}/tracking`);

      const onTracking = (event: MessageEvent<string>) => {
        try {
          observer.next(JSON.parse(event.data) as TrackingUpdateApi);
        } catch (error) {
          observer.error(error);
          source.close();
        }
      };

      source.addEventListener('tracking', onTracking as EventListener);
      source.onerror = () => {
        if (source.readyState === EventSource.CLOSED) {
          observer.error(new Error('Tracking stream closed'));
        }
      };

      return () => {
        source.removeEventListener('tracking', onTracking as EventListener);
        source.close();
      };
    });
  }

  private toDispatchProvider(provider: NearbyProviderApi): DispatchProvider {
    return {
      id: provider.id,
      name: provider.name,
      vehicle: provider.vehicle,
      rating: provider.rating,
      phone: provider.phone,
      position: {
        lat: provider.currentLat,
        lng: provider.currentLng,
      },
      distanceKm: provider.distanceKm,
      etaMinutes: provider.etaMinutes,
    };
  }
}
