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
import { ProviderCatalogService } from '../../core/services/provider.service';

@Component({
  selector: 'app-providers-page',
  standalone: true,
  imports: [CommonModule, FormsModule, DecimalPipe, RouterLink],
  templateUrl: './providers-page.component.html',
  styleUrl: './providers-page.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProvidersPageComponent implements OnInit {
  private readonly providerApi = inject(ProviderCatalogService);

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
  readonly serviceTypes: ProviderServiceType[] = [
    'OIL_CHANGE',
    'TIRE_REPAIR',
    'TOWING_LOCAL',
    'TOWING_LONG',
    'BATTERY_JUMP',
    'EV_CHARGE_FAST',
    'EV_CHARGE_SLOW',
  ];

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

  searchQuery = '';
  cityFilter = '';

  readonly selectedProvider = signal<ProviderCatalogItem | null>(null);
  readonly providerServices = signal<ProviderServiceOffering[]>([]);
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
  addSvcType: ProviderServiceType = 'OIL_CHANGE';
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
      items = items.filter((p) => (p.price ?? 0) <= maxP);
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
      items.sort((a, b) => (a.price ?? 0) - (b.price ?? 0));
    } else if (sort === 'PRICE_DESC') {
      items.sort((a, b) => (b.price ?? 0) - (a.price ?? 0));
    } else if (sort === 'DISTANCE' && lat !== null && lng !== null) {
      items.sort((a, b) => (this.getDistanceKm(a) ?? 9999) - (this.getDistanceKm(b) ?? 9999));
    }
    return items;
  });

  readonly availableCount = computed(() => this.rawProviders().filter((p) => p.available).length);
  readonly avgRating = computed(() => {
    const rated = this.rawProviders().filter((p) => (p.ratingAvg ?? 0) > 0);
    if (!rated.length) return 4.8;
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
    this.loading.set(true);
    this.errorMessage.set('');
    this.providerApi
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
        this.sortBy.set('DISTANCE');
        this.isLocating.set(false);
      },
      () => {
        this.currentLat.set(36.8065);
        this.currentLng.set(10.1815);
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

  getEstimatedArrival(p: ProviderCatalogItem): string {
    if (!p.available || p.status !== 'ACTIVE') return 'Sur rendez-vous';
    const dist = this.getDistanceKm(p);
    if (dist !== null) {
      const mins = Math.max(8, Math.round(dist * 2.2));
      return `Arrivée ~${mins} min`;
    }
    return p.type === 'TOWING' ? 'Départ < 15 min' : 'Réponse rapide';
  }

  getVerifiedInterventions(p: ProviderCatalogItem): number {
    return Math.max(12, (p.ratingCount ?? 10) * 3 + (p.id ?? 1) * 4);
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

  openProvider(p: ProviderCatalogItem): void {
    this.selectedProvider.set(p);
    this.openStatus.set(null);
    if (!p.id) return;

    this.providerApi.getServices(p.id).subscribe({
      next: (s) => this.providerServices.set(s ?? []),
      error: () => this.providerServices.set(p.services ?? []),
    });
    this.providerApi.getAvailability(p.id).subscribe({
      next: (a) => this.providerSlots.set(a ?? []),
      error: () => this.providerSlots.set(p.availabilitySlots ?? []),
    });
    this.providerApi.isOpenNow(p.id).subscribe({
      next: (st) => this.openStatus.set(st),
      error: () => this.openStatus.set(null),
    });
  }

  toggleAvailability(p: ProviderCatalogItem): void {
    if (!p.id) return;
    this.providerApi.toggleAvailability(p.id, !p.available).subscribe({
      next: (updated) => {
        this.statusMessage.set(`${updated.name} : disponibilité mise à jour.`);
        this.selectedProvider.set(updated);
        this.loadProviders();
      },
    });
  }

  rate(p: ProviderCatalogItem, stars: number): void {
    if (!p.id) return;
    this.providerApi.rateProvider(p.id, stars).subscribe({
      next: (updated) => {
        this.statusMessage.set(`Merci ! Note ${stars}/5 enregistrée pour ${updated.name}.`);
        this.selectedProvider.set(updated);
        this.loadProviders();
      },
    });
  }

  addServiceToSelected(): void {
    const p = this.selectedProvider();
    if (!p?.id) return;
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
        },
        error: () => {
          this.saving.set(false);
          this.errorMessage.set('Impossible d’ajouter cette prestation.');
        },
      });
  }

  createProvider(): void {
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
        error: () => {
          this.saving.set(false);
          this.errorMessage.set('Erreur lors de la création du prestataire.');
        },
      });
  }
}
