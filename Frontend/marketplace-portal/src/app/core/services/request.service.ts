import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CreateServiceRequestPayload,
  RequestCategory,
  RequestPageResponse,
  RequestStatus,
  ServiceRequestDetails,
} from '../models/request.model';

@Injectable({ providedIn: 'root' })
export class ServiceRequestApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/api/requests`;

  list(filters?: {
    status?: RequestStatus | '';
    category?: RequestCategory | '';
    page?: number;
    size?: number;
  }): Observable<RequestPageResponse> {
    let params = new HttpParams()
      .set('page', String(filters?.page ?? 0))
      .set('size', String(filters?.size ?? 24));
    if (filters?.status) params = params.set('status', filters.status);
    if (filters?.category) params = params.set('category', filters.category);
    return this.http.get<RequestPageResponse>(this.baseUrl, { params });
  }

  getById(id: number): Observable<ServiceRequestDetails> {
    return this.http.get<ServiceRequestDetails>(`${this.baseUrl}/${id}`);
  }

  create(payload: CreateServiceRequestPayload): Observable<ServiceRequestDetails> {
    return this.http.post<ServiceRequestDetails>(this.baseUrl, payload);
  }

  update(
    id: number,
    payload: Partial<CreateServiceRequestPayload>,
  ): Observable<ServiceRequestDetails> {
    return this.http.put<ServiceRequestDetails>(`${this.baseUrl}/${id}`, payload);
  }

  changeStatus(
    id: number,
    status: RequestStatus,
    comment?: string,
  ): Observable<ServiceRequestDetails> {
    return this.http.put<ServiceRequestDetails>(`${this.baseUrl}/${id}/status`, {
      newStatus: status,
      changedBy: 'customer',
      comment: comment || 'Mise à jour depuis Mecanico Hub',
    });
  }

  assignProvider(id: number, providerId: number): Observable<ServiceRequestDetails> {
    return this.http.put<ServiceRequestDetails>(
      `${this.baseUrl}/${id}/assign/${providerId}`,
      {},
    );
  }
}
