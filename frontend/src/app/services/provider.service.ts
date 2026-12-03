import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of, throwError } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import {
  Provider,
  ProviderType,
  ProviderStatus,
  ServiceOffering,
  AvailabilitySlot,
  OpenStatusResponse
} from '../models/provider.model';

@Injectable({
  providedIn: 'root'
})
export class ProviderApiService {
  private readonly baseUrl = 'http://localhost:8081/api';
  private readonly fallbackStorageKey = 'mecanico-provider-fallback-v1';
  public isBackendOnline = false;

  // Fallback demo dataset matching the seed data
  private fallbackProviders: Provider[] = [
    {
      id: 1,
      userId: 'user-mech-01',
      name: 'AutoFix Mécanique Rapide',
      type: 'MECHANIC',
      description: 'Atelier de mécanique générale, vidange rapide, freins et diagnostic valise multimarque.',
      phone: '+216 20 123 456',
      email: 'contact@autofix.tn',
      address: '24 avenue Habib Bourguiba',
      city: 'Tunis',
      latitude: 36.8065,
      longitude: 10.1815,
      status: 'ACTIVE',
      available: true,
      price: 120,
      ratingAvg: 4.8,
      ratingCount: 42,
      services: [
        { id: 101, providerId: 1, serviceType: 'OIL_CHANGE', basePrice: 150, pricePerKm: 0, estimatedDuration: 35, active: true },
        { id: 102, providerId: 1, serviceType: 'TIRE_REPAIR', basePrice: 80, pricePerKm: 0, estimatedDuration: 20, active: true },
        { id: 103, providerId: 1, serviceType: 'BATTERY_JUMP', basePrice: 120, pricePerKm: 5, estimatedDuration: 25, active: true }
      ],
      availabilitySlots: [
        { id: 201, providerId: 1, dayOfWeek: 1, openTime: '08:30', closeTime: '19:00', available24h: false },
        { id: 202, providerId: 1, dayOfWeek: 2, openTime: '08:30', closeTime: '19:00', available24h: false },
        { id: 203, providerId: 1, dayOfWeek: 3, openTime: '08:30', closeTime: '19:00', available24h: false },
        { id: 204, providerId: 1, dayOfWeek: 4, openTime: '08:30', closeTime: '19:00', available24h: false },
        { id: 205, providerId: 1, dayOfWeek: 5, openTime: '08:30', closeTime: '19:00', available24h: false },
        { id: 206, providerId: 1, dayOfWeek: 6, openTime: '09:00', closeTime: '14:00', available24h: false }
      ]
    },
    {
      id: 2,
      userId: 'user-tow-02',
      name: 'SOS Dépannage & Remorquage 24/7',
      type: 'TOWING',
      description: 'Flotte de dépanneuses modernes disponible 24h/24 pour tout type de véhicule en panne ou accidenté.',
      phone: '+216 22 987 654',
      email: 'sos.remorquage@mecanico.tn',
      address: 'Autoroute Tunis-La Marsa, km 8',
      city: 'La Marsa',
      latitude: 36.8787,
      longitude: 10.3263,
      status: 'ACTIVE',
      available: true,
      price: 180,
      ratingAvg: 4.9,
      ratingCount: 89,
      services: [
        { id: 104, providerId: 2, serviceType: 'TOWING_LOCAL', basePrice: 250, pricePerKm: 15, estimatedDuration: 40, active: true },
        { id: 105, providerId: 2, serviceType: 'TOWING_LONG', basePrice: 500, pricePerKm: 12, estimatedDuration: 90, active: true },
        { id: 106, providerId: 2, serviceType: 'BATTERY_JUMP', basePrice: 150, pricePerKm: 10, estimatedDuration: 20, active: true }
      ],
      availabilitySlots: [
        { id: 207, providerId: 2, dayOfWeek: 1, available24h: true },
        { id: 208, providerId: 2, dayOfWeek: 2, available24h: true },
        { id: 209, providerId: 2, dayOfWeek: 3, available24h: true },
        { id: 210, providerId: 2, dayOfWeek: 4, available24h: true },
        { id: 211, providerId: 2, dayOfWeek: 5, available24h: true },
        { id: 212, providerId: 2, dayOfWeek: 6, available24h: true },
        { id: 213, providerId: 2, dayOfWeek: 7, available24h: true }
      ]
    },
    {
      id: 3,
      userId: 'user-ev-03',
      name: 'VoltHub Recharge Électrique',
      type: 'EV_CHARGING',
      description: 'Bornes de recharge ultra-rapides CCS2 et Type 2 jusqu\'à 150kW avec espace café détente.',
      phone: '+216 50 445 566',
      email: 'contact@volthub.tn',
      address: 'Tunisia Mall, Avenue Mohamed 5',
      city: "L'Ariana",
      latitude: 36.8619,
      longitude: 10.1963,
      status: 'ACTIVE',
      available: true,
      price: 45,
      ratingAvg: 4.7,
      ratingCount: 34,
      services: [
        { id: 107, providerId: 3, serviceType: 'EV_CHARGE_FAST', basePrice: 120, pricePerKm: 0, estimatedDuration: 30, active: true },
        { id: 108, providerId: 3, serviceType: 'EV_CHARGE_SLOW', basePrice: 60, pricePerKm: 0, estimatedDuration: 90, active: true }
      ],
      availabilitySlots: [
        { id: 214, providerId: 3, dayOfWeek: 1, available24h: true },
        { id: 215, providerId: 3, dayOfWeek: 2, available24h: true },
        { id: 216, providerId: 3, dayOfWeek: 3, available24h: true },
        { id: 217, providerId: 3, dayOfWeek: 4, available24h: true },
        { id: 218, providerId: 3, dayOfWeek: 5, available24h: true },
        { id: 219, providerId: 3, dayOfWeek: 6, available24h: true },
        { id: 220, providerId: 3, dayOfWeek: 7, available24h: true }
      ]
    },
    {
      id: 4,
      userId: 'user-fuel-04',
      name: 'CarbuMobile Express',
      type: 'FUEL',
      description: 'Livraison d\'urgence de carburant (Sans Plomb & Diesel) directement à votre emplacement.',
      phone: '+216 26 112 233',
      email: 'assistance@carbumobile.tn',
      address: 'Rue du Lac, Les Berges du Lac',
      city: 'Tunis',
      latitude: 36.8383,
      longitude: 10.2371,
      status: 'ACTIVE',
      available: true,
      price: 80,
      ratingAvg: 4.6,
      ratingCount: 28,
      services: [
        { id: 109, providerId: 4, serviceType: 'BATTERY_JUMP', basePrice: 100, pricePerKm: 8, estimatedDuration: 25, active: true }
      ],
      availabilitySlots: [
        { id: 221, providerId: 4, dayOfWeek: 1, openTime: '06:00', closeTime: '23:00', available24h: false },
        { id: 222, providerId: 4, dayOfWeek: 2, openTime: '06:00', closeTime: '23:00', available24h: false },
        { id: 223, providerId: 4, dayOfWeek: 3, openTime: '06:00', closeTime: '23:00', available24h: false },
        { id: 224, providerId: 4, dayOfWeek: 4, openTime: '06:00', closeTime: '23:00', available24h: false },
        { id: 225, providerId: 4, dayOfWeek: 5, openTime: '06:00', closeTime: '23:00', available24h: false },
        { id: 226, providerId: 4, dayOfWeek: 6, openTime: '06:00', closeTime: '23:00', available24h: false },
        { id: 227, providerId: 4, dayOfWeek: 7, openTime: '06:00', closeTime: '23:00', available24h: false }
      ]
    },
    {
      id: 5,
      userId: 'user-park-05',
      name: 'Central Park Auto Sécurisé',
      type: 'PARKING',
      description: 'Parking souterrain vidéo-surveillé 24/7, gardiennage et bornes de recharge disponibles.',
      phone: '+216 71 778 899',
      email: 'info@centralparkauto.tn',
      address: 'Place Pasteur',
      city: 'Tunis',
      latitude: 36.8448,
      longitude: 10.1895,
      status: 'ACTIVE',
      available: true,
      price: 12,
      ratingAvg: 4.5,
      ratingCount: 57,
      services: [],
      availabilitySlots: [
        { id: 228, providerId: 5, dayOfWeek: 1, available24h: true },
        { id: 229, providerId: 5, dayOfWeek: 2, available24h: true },
        { id: 230, providerId: 5, dayOfWeek: 3, available24h: true },
        { id: 231, providerId: 5, dayOfWeek: 4, available24h: true },
        { id: 232, providerId: 5, dayOfWeek: 5, available24h: true },
        { id: 233, providerId: 5, dayOfWeek: 6, available24h: true },
        { id: 234, providerId: 5, dayOfWeek: 7, available24h: true }
      ]
    },
    {
      id: 6,
      userId: 'user-tow-sousse-06',
      name: 'Sousse Dépannage Express',
      type: 'TOWING',
      description: 'Remorquage rapide à Sousse et dans le Sahel, disponible 24h/24.',
      phone: '+216 73 220 440',
      email: 'contact@sousse-depannage.tn',
      address: 'Route de Tunis, Sousse',
      city: 'Sousse',
      latitude: 35.8256,
      longitude: 10.63699,
      status: 'ACTIVE',
      available: true,
      price: 150,
      ratingAvg: 4.7,
      ratingCount: 18,
      services: [
        { id: 301, providerId: 6, serviceType: 'TOWING_LOCAL', basePrice: 150, pricePerKm: 10, estimatedDuration: 35, active: true },
        { id: 302, providerId: 6, serviceType: 'TOWING_LONG', basePrice: 280, pricePerKm: 8, estimatedDuration: 75, active: true },
        { id: 303, providerId: 6, serviceType: 'BATTERY_JUMP', basePrice: 90, pricePerKm: 5, estimatedDuration: 20, active: true }
      ],
      availabilitySlots: Array.from({ length: 7 }, (_, index) => ({ dayOfWeek: index + 1, available24h: true }))
    }
  ];

  constructor(private http: HttpClient) {
    this.restoreFallbackState();
  }

  getAllProviders(filters?: {
    type?: ProviderType | '';
    city?: string;
    status?: ProviderStatus | '';
    available?: boolean;
    query?: string;
  }): Observable<Provider[]> {
    let params = new HttpParams();
    if (filters?.type) params = params.set('type', filters.type);
    if (filters?.city) params = params.set('city', filters.city);
    if (filters?.status) params = params.set('status', filters.status);
    if (filters?.available !== undefined && filters.available !== null) {
      params = params.set('available', filters.available.toString());
    }
    if (filters?.query) params = params.set('query', filters.query);

    return this.http.get<Provider[]>(`${this.baseUrl}/providers`, { params }).pipe(
      tap(() => (this.isBackendOnline = true)),
      catchError(() => {
        this.isBackendOnline = false;
        // Fallback filter
        let list = [...this.fallbackProviders];
        if (filters?.type) list = list.filter(p => p.type === filters.type);
        if (filters?.city) list = list.filter(p => p.city?.toLowerCase().includes(filters.city!.toLowerCase()));
        if (filters?.status) list = list.filter(p => p.status === filters.status);
        if (filters?.available !== undefined && filters.available !== null) {
          list = list.filter(p => p.available === filters.available);
        }
        if (filters?.query) {
          const q = filters.query.toLowerCase();
          list = list.filter(p => 
            p.name.toLowerCase().includes(q) ||
            p.city?.toLowerCase().includes(q) ||
            p.address?.toLowerCase().includes(q)
          );
        }
        return of(list);
      })
    );
  }

  getProviderById(id: number): Observable<Provider> {
    return this.http.get<Provider>(`${this.baseUrl}/providers/${id}`).pipe(
      tap(() => (this.isBackendOnline = true)),
      catchError(() => {
        const found = this.fallbackProviders.find(p => p.id === id);
        if (found) return of(found);
        return throwError(() => new Error('Prestataire introuvable'));
      })
    );
  }

  createProvider(provider: Provider): Observable<Provider> {
    return this.http.post<Provider>(`${this.baseUrl}/providers`, provider).pipe(
      tap(() => (this.isBackendOnline = true)),
      catchError(() => {
        const newProvider: Provider = {
          ...provider,
          id: Date.now(),
          createdAt: new Date().toISOString(),
          ratingAvg: 0,
          ratingCount: 0,
          services: provider.services || [],
          availabilitySlots: provider.availabilitySlots || []
        };
        this.fallbackProviders.push(newProvider);
        this.persistFallbackState();
        return of(newProvider);
      })
    );
  }

  updateProvider(id: number, provider: Provider): Observable<Provider> {
    return this.http.put<Provider>(`${this.baseUrl}/providers/${id}`, provider).pipe(
      tap(() => (this.isBackendOnline = true)),
      catchError(() => {
        const idx = this.fallbackProviders.findIndex(p => p.id === id);
        if (idx !== -1) {
          this.fallbackProviders[idx] = { ...this.fallbackProviders[idx], ...provider };
          this.persistFallbackState();
          return of(this.fallbackProviders[idx]);
        }
        return throwError(() => new Error('Prestataire non trouvé'));
      })
    );
  }

  deleteProvider(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/providers/${id}`).pipe(
      tap(() => (this.isBackendOnline = true)),
      catchError(() => {
        this.fallbackProviders = this.fallbackProviders.filter(p => p.id !== id);
        this.persistFallbackState();
        return of(void 0);
      })
    );
  }

  deactivateProvider(id: number): Observable<Provider> {
    return this.http.patch<Provider>(`${this.baseUrl}/providers/${id}/deactivate`, {}).pipe(
      tap(() => (this.isBackendOnline = true)),
      catchError(() => {
        const p = this.fallbackProviders.find(x => x.id === id);
        if (p) {
          p.status = 'INACTIVE';
          p.available = false;
          this.persistFallbackState();
          return of(p);
        }
        return throwError(() => new Error('Prestataire non trouvé'));
      })
    );
  }

  updateProviderStatus(id: number, status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED'): Observable<Provider> {
    return this.http.patch<Provider>(`${this.baseUrl}/providers/${id}/status?status=${status}`, {}).pipe(
      tap(() => (this.isBackendOnline = true)),
      catchError(() => {
        const p = this.fallbackProviders.find(x => x.id === id);
        if (p) {
          p.status = status;
          p.available = status === 'ACTIVE';
          this.persistFallbackState();
          return of(p);
        }
        return throwError(() => new Error('Prestataire non trouvé'));
      })
    );
  }

  toggleAvailability(id: number, available: boolean): Observable<Provider> {
    return this.http.patch<Provider>(`${this.baseUrl}/providers/${id}/availability?available=${available}`, {}).pipe(
      tap(() => (this.isBackendOnline = true)),
      catchError(() => {
        const p = this.fallbackProviders.find(x => x.id === id);
        if (p) {
          p.available = available;
          this.persistFallbackState();
          return of(p);
        }
        return throwError(() => new Error('Prestataire non trouvé'));
      })
    );
  }

  updateRating(id: number, rating: number): Observable<Provider> {
    return this.http.post<Provider>(`${this.baseUrl}/providers/${id}/rating`, { rating }).pipe(
      tap(() => (this.isBackendOnline = true)),
      catchError(() => {
        const p = this.fallbackProviders.find(x => x.id === id);
        if (p) {
          const count = p.ratingCount || 0;
          const avg = p.ratingAvg || 0;
          const total = avg * count;
          p.ratingCount = count + 1;
          p.ratingAvg = Math.round(((total + rating) / p.ratingCount) * 10) / 10;
          return of(p);
        }
        return throwError(() => new Error('Prestataire non trouvé'));
      })
    );
  }

  isOpenNow(id: number): Observable<OpenStatusResponse> {
    return this.http.get<OpenStatusResponse>(`${this.baseUrl}/providers/${id}/is-open-now`).pipe(
      tap(() => (this.isBackendOnline = true)),
      catchError(() => {
        const p = this.fallbackProviders.find(x => x.id === id);
        const isOpen = p ? p.available !== false && p.status === 'ACTIVE' : false;
        return of({
          providerId: id,
          openNow: isOpen,
          available24h: false,
          message: isOpen ? 'Ouvert actuellement' : 'Actuellement indisponible'
        });
      })
    );
  }

  // Service Offerings Management
  addService(providerId: number, service: ServiceOffering): Observable<ServiceOffering> {
    return this.http.post<ServiceOffering>(`${this.baseUrl}/providers/${providerId}/services`, service).pipe(
      catchError(() => {
        const p = this.fallbackProviders.find(x => x.id === providerId);
        const newService = { ...service, id: Date.now(), providerId };
        if (p) {
          if (!p.services) p.services = [];
          p.services.push(newService);
        }
        return of(newService);
      })
    );
  }

  updateService(id: number, service: ServiceOffering): Observable<ServiceOffering> {
    return this.http.put<ServiceOffering>(`${this.baseUrl}/services/${id}`, service).pipe(
      catchError(() => {
        for (const p of this.fallbackProviders) {
          if (p.services) {
            const idx = p.services.findIndex(s => s.id === id);
            if (idx !== -1) {
              p.services[idx] = { ...p.services[idx], ...service };
              return of(p.services[idx]);
            }
          }
        }
        return of(service);
      })
    );
  }

  deleteService(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/services/${id}`).pipe(
      catchError(() => {
        for (const p of this.fallbackProviders) {
          if (p.services) {
            p.services = p.services.filter(s => s.id !== id);
          }
        }
        return of(void 0);
      })
    );
  }

  // Availability Management
  setWeeklySlots(providerId: number, slots: AvailabilitySlot[]): Observable<AvailabilitySlot[]> {
    return this.http.put<AvailabilitySlot[]>(`${this.baseUrl}/providers/${providerId}/availability/weekly`, slots).pipe(
      catchError(() => {
        const p = this.fallbackProviders.find(x => x.id === providerId);
        if (p) {
          p.availabilitySlots = [...slots];
        }
        return of(slots);
      })
    );
  }

  private persistFallbackState(): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(this.fallbackStorageKey, JSON.stringify(this.fallbackProviders));
    } catch {
      // Storage may be unavailable; the in-memory fallback still works.
    }
  }

  private restoreFallbackState(): void {
    if (typeof localStorage === 'undefined') return;
    try {
      const stored = localStorage.getItem(this.fallbackStorageKey);
      if (!stored) return;
      const saved = JSON.parse(stored) as Provider[];
      if (!Array.isArray(saved)) return;
      this.fallbackProviders = this.fallbackProviders.map(seed => {
        const current = saved.find(provider => provider.id === seed.id);
        return current ? { ...seed, ...current } : seed;
      });
    } catch {
      // Ignore malformed state and use the bundled fallback dataset.
    }
  }
}
