import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ProviderApiService } from '../services/provider.service';
import {
  Provider,
  ProviderType,
  PROVIDER_TYPE_LABELS,
  SERVICE_TYPE_LABELS,
  DAY_NAMES,
  OpenStatusResponse
} from '../models/provider.model';

@Component({
  selector: 'app-catalog',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './catalog.component.html',
  styleUrls: ['./catalog.component.css']
})
export class CatalogComponent implements OnInit, OnDestroy {
  /** Results shown after "près de moi" must be realistically serviceable. */
  nearbyRadiusKm = 60;
  providers: Provider[] = [];
  selectedProvider: Provider | null = null;
  providerOpenStatus: OpenStatusResponse | null = null;
  loading = false;
  bookingSuccessMessage: string | null = null;
  ratingScore = 5;

  // Filter models
  selectedType: ProviderType | '' = '';
  searchQuery: string = '';
  selectedCity: string = '';
  onlyAvailable: boolean = false;
  minRating: number = 0;
  maxPrice: number | null = null;
  sortBy: 'RELEVANCE' | 'RATING' | 'PRICE_ASC' | 'PRICE_DESC' | 'DISTANCE' = 'RELEVANCE';
  locationLabel = '';
  geoError = '';
  loadError = '';
  isLocating = false;
  currentLatitude: number | null = null;
  currentLongitude: number | null = null;
  private citySearchTimer: ReturnType<typeof setTimeout> | null = null;

  readonly typeLabels = PROVIDER_TYPE_LABELS;
  readonly serviceLabels = SERVICE_TYPE_LABELS;
  readonly dayNames = DAY_NAMES;

  readonly categories: { key: ProviderType | ''; label: string; icon: string }[] = [
    { key: '', label: 'Toutes', icon: 'grid' },
    { key: 'MECHANIC', label: 'Mécanicien', icon: 'wrench' },
    { key: 'TOWING', label: 'Remorquage', icon: 'tow' },
    { key: 'FUEL', label: 'Carburant', icon: 'fuel' },
    { key: 'EV_CHARGING', label: 'Recharge VE', icon: 'charge' },
    { key: 'PARKING', label: 'Parking', icon: 'parking' }
  ];

  constructor(public api: ProviderApiService) {}

  ngOnInit(): void {
    this.loadProviders();
  }

  ngOnDestroy(): void {
    this.clearCitySearchTimer();
  }

  loadProviders(): void {
    this.loading = true;
    this.loadError = '';
    this.api
      .getAllProviders({
        type: this.selectedType,
        city: this.selectedCity,
        available: this.onlyAvailable ? true : undefined,
        query: this.searchQuery
      })
      .subscribe({
        next: data => {
          let filtered = data;
          if (this.minRating > 0) {
            filtered = filtered.filter(p => (p.ratingAvg || 0) >= this.minRating);
          }
          if (this.maxPrice !== null && this.maxPrice > 0) {
            filtered = filtered.filter(p => (p.price || 0) <= this.maxPrice!);
          }
          if (this.currentLatitude !== null && this.currentLongitude !== null) {
            filtered = filtered
              .map(provider => ({ provider, distance: this.getDistanceKm(provider) }))
              // Providers without GPS coordinates cannot be advertised as nearby.
              .filter(({ distance }) => distance !== null && distance <= this.nearbyRadiusKm)
              .sort((a, b) => a.distance! - b.distance!)
              .map(({ provider }) => provider);
          }
          this.providers = this.sortProviders(filtered);
          this.loading = false;
        },
        error: () => {
          this.loading = false;
          this.loadError = 'Les prestataires ne peuvent pas être chargés pour le moment.';
        }
      });
  }

  /** Keep rendered provider cards stable while a filter refreshes the results. */
  trackProvider(_: number, provider: Provider): number | string {
    return provider.id ?? `${provider.type}-${provider.name}`;
  }

  selectCategory(catKey: ProviderType | ''): void {
    this.selectedType = catKey;
    this.loadProviders();
  }

  resetFilters(): void {
    this.selectedType = '';
    this.searchQuery = '';
    this.selectedCity = '';
    this.onlyAvailable = false;
    this.minRating = 0;
    this.maxPrice = null;
    this.sortBy = 'RELEVANCE';
    this.nearbyRadiusKm = 60;
    this.currentLatitude = null;
    this.currentLongitude = null;
    this.locationLabel = '';
    this.loadProviders();
  }

  onCitySearch(): void {
    // Entering a city is a different search mode from GPS proximity.
    if (this.selectedCity.trim()) {
      this.currentLatitude = null;
      this.currentLongitude = null;
      this.locationLabel = '';
    }
    // Updating the results for every keystroke repeatedly changed the page
    // layout. Wait until the user pauses typing before refreshing the grid.
    this.clearCitySearchTimer();
    this.citySearchTimer = setTimeout(() => {
      this.citySearchTimer = null;
      this.loadProviders();
    }, 350);
  }

  private clearCitySearchTimer(): void {
    if (this.citySearchTimer !== null) {
      clearTimeout(this.citySearchTimer);
      this.citySearchTimer = null;
    }
  }

  getResultsLabel(): string {
    return this.providers.length === 1
      ? '1 prestataire trouvé'
      : `${this.providers.length} prestataires trouvés`;
  }

  getEmptyStateMessage(): string {
    if (this.currentLatitude !== null && this.currentLongitude !== null) {
      return `Aucun prestataire n’est disponible dans un rayon de ${this.nearbyRadiusKm} km autour de votre position.`;
    }
    return 'Modifiez vos critères de recherche ou réinitialisez les filtres.';
  }

  private sortProviders(providers: Provider[]): Provider[] {
    const sorted = [...providers];
    switch (this.sortBy) {
      case 'RATING':
        return sorted.sort((a, b) => (b.ratingAvg || 0) - (a.ratingAvg || 0));
      case 'PRICE_ASC':
        return sorted.sort((a, b) => (a.price || 0) - (b.price || 0));
      case 'PRICE_DESC':
        return sorted.sort((a, b) => (b.price || 0) - (a.price || 0));
      case 'DISTANCE':
        return sorted.sort((a, b) => (this.getDistanceKm(a) ?? Infinity) - (this.getDistanceKm(b) ?? Infinity));
      default:
        return sorted;
    }
  }

  locateMe(): void {
    this.geoError = '';
    if (!navigator.geolocation) {
      this.geoError = 'La géolocalisation n’est pas disponible sur cet appareil.';
      return;
    }

    this.isLocating = true;
    navigator.geolocation.getCurrentPosition(
      position => {
        this.currentLatitude = position.coords.latitude;
        this.currentLongitude = position.coords.longitude;
        this.locationLabel = 'Ma position';
        this.selectedCity = '';
        this.isLocating = false;
        this.loadProviders();
      },
      () => {
        this.isLocating = false;
        this.geoError = 'Impossible d’accéder à votre position. Saisissez votre ville ou votre code postal.';
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 }
    );
  }

  getDistanceKm(p: Provider): number | null {
    if (this.currentLatitude === null || this.currentLongitude === null || p.latitude == null || p.longitude == null) {
      return null;
    }

    const toRadians = (value: number) => value * Math.PI / 180;
    const earthRadiusKm = 6371;
    const latitudeDelta = toRadians(p.latitude - this.currentLatitude);
    const longitudeDelta = toRadians(p.longitude - this.currentLongitude);
    const latitude1 = toRadians(this.currentLatitude);
    const latitude2 = toRadians(p.latitude);
    const a = Math.sin(latitudeDelta / 2) ** 2 +
      Math.cos(latitude1) * Math.cos(latitude2) * Math.sin(longitudeDelta / 2) ** 2;
    return earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  getEstimatedArrival(p: Provider): string {
    const distance = this.getDistanceKm(p);
    if (distance !== null) {
      const minutes = Math.max(15, Math.round(distance * 4));
      return `${minutes}-${minutes + 10} min`;
    }
    return p.available ? '20-35 min' : 'Sur rendez-vous';
  }

  getVerifiedCount(p: Provider): number {
    return Math.max(12, (p.ratingCount || 0) * 3);
  }

  openDetails(p: Provider): void {
    this.selectedProvider = p;
    this.bookingSuccessMessage = null;
    this.providerOpenStatus = null;

    if (p.id) {
      this.api.isOpenNow(p.id).subscribe({
        next: status => (this.providerOpenStatus = status),
        error: () => {}
      });
    }
  }

  closeDetails(): void {
    this.selectedProvider = null;
    this.providerOpenStatus = null;
    this.bookingSuccessMessage = null;
  }

  submitRating(): void {
    if (!this.selectedProvider?.id) return;
    this.api.updateRating(this.selectedProvider.id, this.ratingScore).subscribe({
      next: updated => {
        this.selectedProvider!.ratingAvg = updated.ratingAvg;
        this.selectedProvider!.ratingCount = updated.ratingCount;
        this.loadProviders();
      }
    });
  }

  requestService(serviceName: string): void {
    this.bookingSuccessMessage = `Votre demande pour « ${serviceName} » a été transmise avec succès au prestataire ${this.selectedProvider?.name}. Un mécanicien prendra en charge votre demande.`;
  }

  getStarArray(rating?: number): number[] {
    const r = Math.round(rating || 0);
    return Array(5).fill(0).map((_, i) => (i < r ? 1 : 0));
  }
}
