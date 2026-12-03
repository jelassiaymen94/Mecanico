import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { HubAuthService } from '../hub-auth.service';
import {
  EligibleRequest,
  ProviderRating,
  Review,
  ReviewCreateRequest,
  ReviewPage,
  ReviewReply,
  ReviewStats,
  ReviewStatus,
  ReviewUpdateRequest,
} from '../models/review.model';

@Injectable({ providedIn: 'root' })
export class ReviewService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(HubAuthService);
  private readonly baseUrl = `${environment.apiBaseUrl}/api/reviews`;

  private authHeaders(): HttpHeaders {
    const token = this.auth.token();
    return token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders();
  }

  private pageParams(page: number, size: number): HttpParams {
    return new HttpParams().set('page', page).set('size', size).set('sort', 'createdAt,desc');
  }

  getEligible(): Observable<EligibleRequest[]> {
    return this.http.get<EligibleRequest[]>(`${this.baseUrl}/eligible`, {
      headers: this.authHeaders(),
    });
  }

  createReview(request: ReviewCreateRequest): Observable<Review> {
    return this.http.post<Review>(this.baseUrl, request, {
      headers: this.authHeaders(),
    });
  }

  getReview(id: string): Observable<Review> {
    return this.http.get<Review>(`${this.baseUrl}/${id}`, {
      headers: this.authHeaders(),
    });
  }

  getMyReviews(page = 0, size = 10): Observable<ReviewPage> {
    return this.http.get<ReviewPage>(`${this.baseUrl}/me`, {
      headers: this.authHeaders(),
      params: this.pageParams(page, size),
    });
  }

  getProviderReviews(providerId: number | 'me', page = 0, size = 10): Observable<ReviewPage> {
    const path =
      providerId === 'me'
        ? `${this.baseUrl}/provider/me`
        : `${this.baseUrl}/provider/${providerId}`;
    return this.http.get<ReviewPage>(path, {
      headers: this.authHeaders(),
      params: this.pageParams(page, size),
    });
  }

  getProviderRating(providerId: number | 'me'): Observable<ProviderRating> {
    const path =
      providerId === 'me'
        ? `${this.baseUrl}/provider/me/rating`
        : `${this.baseUrl}/provider/${providerId}/rating`;
    return this.http.get<ProviderRating>(path, {
      headers: this.authHeaders(),
    });
  }

  getCustomerReviews(customerId: number, page = 0, size = 10): Observable<ReviewPage> {
    return this.http.get<ReviewPage>(`${this.baseUrl}/customer/${customerId}`, {
      headers: this.authHeaders(),
      params: this.pageParams(page, size),
    });
  }

  updateReview(id: string, request: ReviewUpdateRequest): Observable<Review> {
    return this.http.put<Review>(`${this.baseUrl}/${id}`, request, {
      headers: this.authHeaders(),
    });
  }

  deleteReview(id: string): Observable<Review> {
    return this.http.delete<Review>(`${this.baseUrl}/${id}`, {
      headers: this.authHeaders(),
    });
  }

  flagReview(id: string, reason: string): Observable<Review> {
    return this.http.put<Review>(
      `${this.baseUrl}/${id}/flag`,
      { reason },
      { headers: this.authHeaders() },
    );
  }

  moderateReview(id: string, status: ReviewStatus, comment: string | null): Observable<Review> {
    return this.http.put<Review>(
      `${this.baseUrl}/${id}/status`,
      { status, comment },
      { headers: this.authHeaders() },
    );
  }

  replyToReview(id: string, message: string): Observable<ReviewReply> {
    return this.http.post<ReviewReply>(
      `${this.baseUrl}/${id}/reply`,
      { message },
      { headers: this.authHeaders() },
    );
  }

  updateReply(id: string, message: string): Observable<ReviewReply> {
    return this.http.put<ReviewReply>(
      `${this.baseUrl}/${id}/reply`,
      { message },
      { headers: this.authHeaders() },
    );
  }

  listAll(status: ReviewStatus | '', page = 0, size = 20): Observable<ReviewPage> {
    let params = this.pageParams(page, size);
    if (status) {
      params = params.set('status', status);
    }
    return this.http.get<ReviewPage>(this.baseUrl, {
      headers: this.authHeaders(),
      params,
    });
  }

  getStats(): Observable<ReviewStats> {
    return this.http.get<ReviewStats>(`${this.baseUrl}/stats`, {
      headers: this.authHeaders(),
    });
  }
}
