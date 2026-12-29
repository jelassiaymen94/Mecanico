import { CommonModule, DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, Observable, of, Subscription } from 'rxjs';
import {
  DAY_NAMES,
  OpenStatusResponse,
  PROVIDER_SERVICE_LABELS,
  PROVIDER_TYPE_LABELS,
  ProviderAvailabilitySlot,
  ProviderCatalogItem,
  ProviderServiceOffering,
  ProviderServiceType,
  ProviderType,
} from '../../core/models/provider.model';
import { InterventionWeather, ProviderCatalogService, ProviderQuote } from '../../core/services/provider.service';
import { HubAuthService } from '../../core/hub-auth.service';

@Component({
  selector: 'app-providers-page',
  standalone: true,
  imports: [CommonModule, FormsModule, DecimalPipe, RouterLink],
  templateUrl: './providers-page.component.html',
  styleUrl: './providers-page.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProvidersPageComponent implements OnInit {
  readonly auth = inject(HubAuthService);
  readonly canCreateProvider = computed(() => this.auth.isAdmin() || this.auth.user()?.role === 'PROVIDER');
  readonly isClient = computed(() => this.auth.user()?.role === 'DRIVER');
  private readonly providerApi = inject(ProviderCatalogService);
  private compareRequest?: Subscription;
  private catalogRequest?: Subscription;
  private detailRequest?: Subscription;

  readonly typeLabels = PROVIDER_TYPE_LABELS;
  readonly serviceLabels = PROVIDER_SERVICE_LABELS;
  readonly dayNames = DAY_NAMES;
  readonly providerTypes: ProviderType[] = [
    'MECHANIC',
    'TOWING',
    'FUEL',
    'EV_CHARGING',
    'PARKING',
  ];
  readonly serviceTypes = Object.keys(PROVIDER_SERVICE_LABELS) as ProviderServiceType[];

  readonly rawProviders = signal<ProviderCatalogItem[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly statusMessage = signal('');
  readonly errorMessage = signal('');

  readonly selectedType = signal<ProviderType | ''>('');
  readonly onlyAvailable = signal(false);
  readonly minRating = signal(0);
  readonly maxPrice = signal<number | null>(null);
  readonly sortBy = signal<'RELEVANCE' | 'DISTANCE' | 'RATING' | 'PRICE_ASC' | 'PRICE_DESC'>('RELEVANCE');
  readonly nearbyRadiusKm = signal(60);

  readonly isLocating = signal(false);
  readonly geoError = signal('');
  readonly currentLat = signal<number | null>(null);
  readonly currentLng = signal<number | null>(null);

  saveDetails(provider: ProviderCatalogItem, item: ProviderServiceOffering | ProviderAvailabilitySlot): void {
    if (!this.canManage(provider) || this.saving()) return;
    this.errorMessage.set('');
    const request = 'dayOfWeek' in item ? this.providerApi.saveHours(item) : this.providerApi.saveOffer(item);
    this.saving.set(true);
    const result: Observable<unknown> = request;
    result.subscribe({
      next: () => { this.saving.set(false); this.statusMessage.set('Modification enregistrée.'); this.openProvider(provider); this.invalidateComparison(); this.loadProviders(); },
      error: error => { this.saving.set(false); this.showWriteError(error, 'Vérifiez les valeurs et réessayez.'); }
    });
  }

  deactivateOffer(provider: ProviderCatalogItem, offer: ProviderServiceOffering): void {
    this.saveDetails(provider, { ...offer, active: false });
  }

  quoteType: ProviderServiceType = 'TOWING_LOCAL';
  quoteAt = '';
  quoteLat: number | null = null;
  quoteLng: number | null = null;
  quoteRadiusKm = 60;
  closureDate = '';
  readonly quotes = signal<ProviderQuote[]>([]);
  readonly quoteSort = signal<'PRICE' | 'TIME'>('PRICE');
  readonly sortedQuotes = computed(() => {
    const quotes = this.quotes();
    if (this.quoteSort() === 'PRICE') return quotes;
    const travelTime = (quote: ProviderQuote) => quote.travelTimeMinutes ?? Number.MAX_SAFE_INTEGER;
    return [...quotes].sort((a, b) => travelTime(a) - travelTime(b));
  });
  readonly hasTravelTime = computed(() => this.quotes().some(quote => quote.travelTimeMinutes != null));
  readonly quoteMessage = signal('');
  readonly comparing = signal(false);
  readonly interventionWeather = signal<InterventionWeather | null>(null);
  readonly weatherMessage = signal('');
  readonly showCatalog = signal(true);

  invalidateComparison(): void {
    this.compareRequest?.unsubscribe();
    this.comparing.set(false);
    this.quotes.set([]);
    this.quoteMessage.set('');
    this.interventionWeather.set(null);
    this.weatherMessage.set('');
  }

  useQuoteLocation(lat: number, lng: number): void {
    this.quoteLat = lat;
    this.quoteLng = lng;
    this.invalidateComparison();
  }

  compare(): void {
    if (!this.quoteAt || this.quoteLat === null || this.quoteLng === null) return;
    this.invalidateComparison();
    this.showCatalog.set(false);
    this.comparing.set(true);
    this.quoteMessage.set('Recherche en cours…');
    const request = new Subscription();
    this.compareRequest = request;
    request.add(this.providerApi.quotes(this.quoteType, this.quoteAt, this.quoteLat, this.quoteLng, this.quoteRadiusKm).subscribe({
      next: rows => {
        this.quotes.set(rows);
        if (!this.hasTravelTime()) this.quoteSort.set('PRICE');
        this.quoteMessage.set(rows.length ? `${rows.length} offre(s) disponible(s)` : 'Aucune offre disponible à cette heure dans ce rayon.');
        this.comparing.set(false);
      },
      error: () => { this.comparing.set(false); this.quoteMessage.set('Recherche indisponible. Réessayer.'); }
    }));
    request.add(this.providerApi.weather(this.quoteAt, this.quoteLat, this.quoteLng).subscribe({
      next: forecast => {
        if (forecast.status === 'AVAILABLE') {
          this.interventionWeather.set(forecast);
        } else if (forecast.status === 'OUTSIDE_FORECAST') {
          this.weatherMessage.set('Prévisions disponibles pour les interventions prévues dans les 7 prochains jours.');
        } else {
          this.weatherMessage.set('Prévision météo indisponible pour ce lieu.');
        }
      },
      error: () => this.weatherMessage.set('Prévision météo indisponible pour ce lieu.'),
    }));
  }

  changeClosure(provider: ProviderCatalogItem, closed: boolean): void {
    if (!this.canManage(provider) || !provider.id || !this.closureDate || this.saving()) return;
    this.errorMessage.set('');
    this.saving.set(true);
    this.providerApi.closure(provider.id, this.closureDate, closed).subscribe({
      next: () => { this.saving.set(false); this.statusMessage.set('Calendrier enregistré.'); this.openProvider(provider); this.invalidateComparison(); },
      error: error => { this.saving.set(false); this.showWriteError(error, 'Modification du calendrier impossible.'); }
    });
  }

  searchQuery = '';
  cityFilter = '';

  readonly selectedProvider = signal<ProviderCatalogItem | null>(null);
  readonly providerServices = signal<ProviderServiceOffering[]>([]);
  readonly publicOffers = computed(() => {
    const supported = this.selectedProvider()?.supportedServiceTypes ?? [];
    return this.providerServices().filter(offer => offer.active && supported.includes(offer.serviceType));
  });
  readonly providerSlots = signal<ProviderAvailabilitySlot[]>([]);
  readonly openStatus = signal<OpenStatusResponse | null>(null);

  readonly showCreateModal = signal(false);

  // Create provider form
  newName = '';
  newType: ProviderType = 'MECHANIC';
  newCity = 'Tunis';
  newAddress = '';
  newPhone = '+216 20 000 000';
  newEmail = '';
  newLatitude = 36.8065;
  newLongitude = 10.1815;
  newDescription = '';
  newPrice = 120;

  // Add service form inside detail modal
  addSvcType: ProviderServiceType | '' = '';
  addSvcBasePrice = 120;
  addSvcDuration = 35;

  readonly providers = computed(() => {
    let items = [...this.rawProviders()];
    const minR = this.minRating();
    if (minR > 0) {
      items = items.filter((p) => (p.ratingAvg ?? 0) >= minR);
    }
    const maxP = this.maxPrice();
    if (maxP !== null && maxP > 0) {
      items = items.filter((p) => (this.catalogPrice(p) ?? Infinity) <= maxP);
    }
    const lat = this.currentLat();
    const lng = this.currentLng();
    if (lat !== null && lng !== null) {
      const radius = this.nearbyRadiusKm();
      items = items.filter((p) => {
        const d = this.getDistanceKm(p);
        return d !== null && d <= radius;
      });
    }

    const sort = this.sortBy();
    if (sort === 'RATING') {
      items.sort((a, b) => (b.ratingAvg ?? 0) - (a.ratingAvg ?? 0));
    } else if (sort === 'PRICE_ASC') {
      items.sort((a, b) => (this.catalogPrice(a) ?? Infinity) - (this.catalogPrice(b) ?? Infinity));
    } else if (sort === 'PRICE_DESC') {
      items.sort((a, b) => (this.catalogPrice(b) ?? -Infinity) - (this.catalogPrice(a) ?? -Infinity));
    } else if (sort === 'DISTANCE' && lat !== null && lng !== null) {
      items.sort((a, b) => (this.getDistanceKm(a) ?? 9999) - (this.getDistanceKm(b) ?? 9999));
    }
    return items;
  });

  readonly availableCount = computed(() => this.rawProviders().filter((p) => p.status === 'ACTIVE' && p.available).length);
  readonly avgRating = computed(() => {
    const rated = this.rawProviders().filter((p) => (p.ratingAvg ?? 0) > 0);
    if (!rated.length) return null;
    return (
      Math.round(
        (rated.reduce((sum, p) => sum + (p.ratingAvg ?? 0), 0) / rated.length) * 10,
      ) / 10
    );
  });

  ngOnInit(): void {
    this.loadProviders();
  }

  loadProviders(): void {
    this.catalogRequest?.unsubscribe();
    this.loading.set(true);
    this.errorMessage.set('');
    this.catalogRequest = this.providerApi
      .getProviders({
        type: this.selectedType() || undefined,
        city: this.cityFilter || undefined,
        available: this.onlyAvailable() ? true : undefined,
        query: this.searchQuery || undefined,
      })
      .subscribe({
        next: (list) => {
          this.rawProviders.set(list ?? []);
          this.loading.set(false);
        },
        error: () => {
          this.loading.set(false);
          this.errorMessage.set('Le service Prestataires est momentanément indisponible.');
        },
      });
  }

  locateMe(): void {
    if (!navigator.geolocation) {
      this.geoError.set('La géolocalisation n’est pas supportée par votre navigateur.');
      return;
    }
    this.isLocating.set(true);
    this.geoError.set('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        this.currentLat.set(pos.coords.latitude);
        this.currentLng.set(pos.coords.longitude);
        this.useQuoteLocation(pos.coords.latitude, pos.coords.longitude);
        this.sortBy.set('DISTANCE');
        this.isLocating.set(false);
      },
      () => {
        this.currentLat.set(36.8065);
        this.currentLng.set(10.1815);
        this.useQuoteLocation(36.8065, 10.1815);
        this.sortBy.set('DISTANCE');
        this.isLocating.set(false);
        this.statusMessage.set('Position centrée sur Tunis (36.8065, 10.1815).');
      },
      { timeout: 6000 },
    );
  }

  getDistanceKm(p: ProviderCatalogItem): number | null {
    const lat1 = this.currentLat();
    const lng1 = this.currentLng();
    if (lat1 === null || lng1 === null || p.latitude == null || p.longitude == null) {
      return null;
    }
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(p.latitude - lat1);
    const dLon = toRad(p.longitude - lng1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) *
        Math.cos(toRad(p.latitude)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  }

  getProviderImage(type: ProviderType): string {
    const map: Record<ProviderType, string> = {
      MECHANIC: '/workshop-showcase.jpg',
      TOWING: '/roadside-assistance.jpg',
      EV_CHARGING: '/dashboard-cockpit.jpg',
      FUEL: '/hero-mecanico.jpg',
      PARKING: '/parts-showcase.jpg',
    };
    return map[type] ?? '/workshop-showcase.jpg';
  }

  selectType(type: ProviderType | ''): void {
    this.selectedType.set(type);
    this.loadProviders();
  }

  toggleAvailableFilter(): void {
    this.onlyAvailable.set(!this.onlyAvailable());
    this.loadProviders();
  }

  resetFilters(): void {
    this.selectedType.set('');
    this.onlyAvailable.set(false);
    this.minRating.set(0);
    this.maxPrice.set(null);
    this.sortBy.set('RELEVANCE');
    this.currentLat.set(null);
    this.currentLng.set(null);
    this.searchQuery = '';
    this.cityFilter = '';
    this.loadProviders();
  }

  activeOffers(provider: ProviderCatalogItem): ProviderServiceOffering[] {
    return (provider.services ?? []).filter(offer => offer.active && provider.supportedServiceTypes?.includes(offer.serviceType));
  }

  catalogPrice(provider: ProviderCatalogItem): number | null {
    if (!provider.services?.length) return provider.price ?? null;
    const prices = this.activeOffers(provider).map(offer => offer.basePrice).filter(price => price != null);
    return prices.length ? Math.min(...prices) : null;
  }

  openQuotedProvider(id: number): void {
    this.providerApi.getProviderById(id).subscribe({
      next: provider => this.openProvider(provider),
      error: () => this.errorMessage.set('Impossible de charger la fiche du prestataire.'),
    });
  }

  openProvider(p: ProviderCatalogItem): void {
    this.detailRequest?.unsubscribe();
    this.selectedProvider.set(p);
    this.errorMessage.set('');
    if (!this.canManage(p)) this.closureDate = '';
    this.addSvcType = '';
    this.providerServices.set(p.services ?? []);
    this.providerSlots.set(p.availabilitySlots ?? []);
    this.openStatus.set(null);
    if (!p.id) return;

    this.detailRequest = forkJoin({
      services: this.providerApi.getServices(p.id).pipe(catchError(() => of(p.services ?? []))),
      hours: this.providerApi.getAvailability(p.id).pipe(catchError(() => of(p.availabilitySlots ?? []))),
      status: this.providerApi.isOpenNow(p.id).pipe(catchError(() => of(null))),
    }).subscribe(({ services, hours, status }) => {
      this.providerServices.set(services);
      this.providerSlots.set(hours);
      this.openStatus.set(status);
    });
  }

  toggleAvailability(p: ProviderCatalogItem): void {
    if (!this.canManage(p) || !p.id || this.saving()) return;
    this.errorMessage.set('');
    this.saving.set(true);
    this.providerApi.toggleAvailability(p.id, !p.available).subscribe({
      next: (updated) => {
        this.saving.set(false);
        this.statusMessage.set(`${updated.name} : disponibilité mise à jour.`);
        this.selectedProvider.set(updated);
        this.invalidateComparison();
        this.loadProviders();
      },
      error: error => { this.saving.set(false); this.showWriteError(error, 'Impossible de modifier la disponibilité.'); },
    });
  }

  canManage(provider: ProviderCatalogItem): boolean {
    const user = this.auth.user();
    return this.auth.isAdmin() || (user?.role === 'PROVIDER' && provider.userId === String(user.id));
  }

  private showWriteError(error: {status?: number}, fallback: string): void {
    const message = error.status === 401 ? 'Reconnecte-toi pour continuer.'
      : error.status === 403 ? 'Ton compte ne peut pas modifier cette fiche.'
      : fallback;
    this.errorMessage.set(message);
  }

  addServiceToSelected(): void {
    const p = this.selectedProvider();
    if (!p?.id || !this.canManage(p) || this.saving()
      || !this.addSvcType || !p.supportedServiceTypes?.includes(this.addSvcType)) return;
    this.errorMessage.set('');
    this.saving.set(true);
    this.providerApi
      .addService(p.id, {
        serviceType: this.addSvcType,
        basePrice: Number(this.addSvcBasePrice),
        pricePerKm: 0,
        estimatedDuration: Number(this.addSvcDuration),
        active: true,
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.statusMessage.set('Prestation ajoutée au catalogue du prestataire.');
          this.openProvider(p);
          this.invalidateComparison();
          this.loadProviders();
        },
        error: error => {
          this.saving.set(false);
          this.showWriteError(error, 'Impossible d’ajouter cette prestation.');
        },
      });
  }

  createProvider(): void {
    if (!this.canCreateProvider() || this.saving()) return;
    if (!this.newName.trim() || !this.newCity.trim()) {
      this.errorMessage.set('Nom et ville sont obligatoires.');
      return;
    }
    this.saving.set(true);
    this.errorMessage.set('');
    this.providerApi
      .createProvider({
        name: this.newName.trim(),
        type: this.newType,
        city: this.newCity.trim(),
        address: this.newAddress.trim() || undefined,
        phone: this.newPhone.trim() || undefined,
        email: this.newEmail.trim() || undefined,
        latitude: Number(this.newLatitude),
        longitude: Number(this.newLongitude),
        description: this.newDescription.trim() || undefined,
        price: Number(this.newPrice || 100),
        status: 'ACTIVE',
        available: true,
      })
      .subscribe({
        next: (created) => {
          this.saving.set(false);
          this.showCreateModal.set(false);
          this.newName = '';
          this.newAddress = '';
          this.newDescription = '';
          this.statusMessage.set(`${created.name} ajouté au réseau Mecanico.`);
          this.loadProviders();
        },
        error: error => {
          this.saving.set(false);
          this.showWriteError(error, 'Erreur lors de la création du prestataire.');
        },
      });
  }
}
