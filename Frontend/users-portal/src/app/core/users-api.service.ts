import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  AddressPayload,
  AdminCreateUserPayload,
  AdminUpdateUserPayload,
  AdminUserFilters,
  PageResponse,
  ProfilePayload,
  User,
  UserAddress,
  UserRole,
  UserStats,
  UserStatus,
  DriverLicense,
  UserSession,
  NotificationPreferences,
} from './models';

@Injectable({ providedIn: 'root' })
export class UsersApi {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl;

  getProfile(): Observable<User> {
    return this.http.get<User>(`${this.base}/users/me`);
  }

  updateProfile(payload: ProfilePayload): Observable<User> {
    return this.http.put<User>(`${this.base}/users/me`, payload);
  }

  changePassword(currentPassword: string, newPassword: string): Observable<void> {
    return this.http.put<void>(`${this.base}/users/me/password`, { currentPassword, newPassword });
  }

  getAddresses(): Observable<UserAddress[]> {
    return this.http.get<UserAddress[]>(`${this.base}/users/me/addresses`);
  }

  addAddress(payload: AddressPayload): Observable<UserAddress> {
    return this.http.post<UserAddress>(`${this.base}/users/me/addresses`, payload);
  }

  updateAddress(id: number, payload: AddressPayload): Observable<UserAddress> {
    return this.http.put<UserAddress>(`${this.base}/users/me/addresses/${id}`, payload);
  }

  deleteAddress(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/users/me/addresses/${id}`);
  }

  setDefaultAddress(id: number): Observable<UserAddress> {
    return this.http.patch<UserAddress>(`${this.base}/users/me/addresses/${id}/default`, {});
  }

  getLicense(): Observable<DriverLicense | null> {
    return this.http.get<DriverLicense | null>(`${this.base}/users/me/license`);
  }

  saveLicense(payload: DriverLicense): Observable<DriverLicense> {
    return this.http.put<DriverLicense>(`${this.base}/users/me/license`, payload);
  }

  deleteLicense(): Observable<void> {
    return this.http.delete<void>(`${this.base}/users/me/license`);
  }

  getSessions(): Observable<UserSession[]> {
    return this.http.get<UserSession[]>(`${this.base}/users/me/sessions`);
  }

  revokeSession(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/users/me/sessions/${id}`);
  }

  revokeOtherSessions(currentRefreshToken: string): Observable<void> {
    return this.http.post<void>(`${this.base}/users/me/sessions/revoke-others`, { currentRefreshToken });
  }

  getNotificationPreferences(): Observable<NotificationPreferences> {
    return this.http.get<NotificationPreferences>(`${this.base}/users/me/notification-preferences`);
  }

  saveNotificationPreferences(payload: NotificationPreferences): Observable<NotificationPreferences> {
    return this.http.put<NotificationPreferences>(`${this.base}/users/me/notification-preferences`, payload);
  }

  getStats(): Observable<UserStats> {
    return this.http.get<UserStats>(`${this.base}/admin/users/stats`);
  }

  searchUsers(filters: AdminUserFilters): Observable<PageResponse<User>> {
    let params = new HttpParams()
      .set('page', String(filters.page ?? 0))
      .set('size', String(filters.size ?? 10));
    if (filters.search?.trim()) {
      params = params.set('search', filters.search.trim());
    }
    if (filters.role) {
      params = params.set('role', filters.role);
    }
    if (filters.status) {
      params = params.set('status', filters.status);
    }
    return this.http.get<PageResponse<User>>(`${this.base}/admin/users`, { params });
  }

  adminCreateUser(payload: AdminCreateUserPayload): Observable<User> {
    return this.http.post<User>(`${this.base}/admin/users`, payload);
  }

  adminUpdateUser(id: number, payload: AdminUpdateUserPayload): Observable<User> {
    return this.http.put<User>(`${this.base}/admin/users/${id}`, payload);
  }

  adminUpdateRole(id: number, role: UserRole): Observable<User> {
    return this.http.patch<User>(`${this.base}/admin/users/${id}/role`, { role });
  }

  adminUpdateStatus(id: number, status: UserStatus): Observable<User> {
    return this.http.patch<User>(`${this.base}/admin/users/${id}/status`, { status });
  }

  adminDeleteUser(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/admin/users/${id}`);
  }
}
