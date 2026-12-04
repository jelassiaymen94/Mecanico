import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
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
  private readonly baseUrl = `${environment.reviewsApiBaseUrl}/api/reviews`;

  getEligible(): Observable<EligibleRequest[]> {
    return this.http.get<EligibleRequest[]>(`${this.baseUrl}/eligible`);
  }

  createReview(request: ReviewCreateRequest): Observable<Review> {
    return this.http.post<Review>(this.baseUrl, request);
  }

  getReview(id: string): Observable<Review> {
    return this.http.get<Review>(`${this.baseUrl}/${id}`);
  }

  getMyReviews(page = 0, size = 10): Observable<ReviewPage> {
    return this.http.get<ReviewPage>(`${this.baseUrl}/me`, {
      params: this.pageParams(page, size),
    });
  }

  getProviderReviews(providerId: number | 'me', page = 0, size = 10): Observable<ReviewPage> {
    const path =
      providerId === 'me'
        ? `${this.baseUrl}/provider/me`
        : `${this.baseUrl}/provider/${providerId}`;
    return this.http.get<ReviewPage>(path, {
      params: this.pageParams(page, size),
    });
  }

  getProviderRating(providerId: number | 'me'): Observable<ProviderRating> {
    const path =
      providerId === 'me'
        ? `${this.baseUrl}/provider/me/rating`
        : `${this.baseUrl}/provider/${providerId}/rating`;
    return this.http.get<ProviderRating>(path);
  }

  getCustomerReviews(customerId: number, page = 0, size = 10): Observable<ReviewPage> {
    return this.http.get<ReviewPage>(`${this.baseUrl}/customer/${customerId}`, {
      params: this.pageParams(page, size),
    });
  }

  updateReview(id: string, request: ReviewUpdateRequest): Observable<Review> {
    return this.http.put<Review>(`${this.baseUrl}/${id}`, request);
  }

  deleteReview(id: string): Observable<Review> {
    return this.http.delete<Review>(`${this.baseUrl}/${id}`);
  }

  flagReview(id: string, reason: string): Observable<Review> {
    return this.http.put<Review>(`${this.baseUrl}/${id}/flag`, { reason });
  }

  moderateReview(id: string, status: ReviewStatus, comment: string | null): Observable<Review> {
    return this.http.put<Review>(`${this.baseUrl}/${id}/status`, { status, comment });
  }

  replyToReview(id: string, message: string): Observable<ReviewReply> {
    return this.http.post<ReviewReply>(`${this.baseUrl}/${id}/reply`, { message });
  }

  updateReply(id: string, message: string): Observable<ReviewReply> {
    return this.http.put<ReviewReply>(`${this.baseUrl}/${id}/reply`, { message });
  }

  listAll(status: ReviewStatus | '', page = 0, size = 20): Observable<ReviewPage> {
    let params = this.pageParams(page, size);
    if (status) {
      params = params.set('status', status);
    }
    return this.http.get<ReviewPage>(this.baseUrl, { params });
  }

  getStats(): Observable<ReviewStats> {
    return this.http.get<ReviewStats>(`${this.baseUrl}/stats`);
  }

  private pageParams(page: number, size: number): HttpParams {
    return new HttpParams().set('page', page).set('size', size).set('sort', 'createdAt,desc');
  }
}
