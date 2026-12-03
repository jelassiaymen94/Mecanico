import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { switchMap } from 'rxjs/operators';
import { ProviderApiService } from '../services/provider.service';
import {
  Provider,
  ProviderType,
  ProviderStatus,
  ServiceOffering,
  AvailabilitySlot,
  ServiceType,
  PROVIDER_TYPE_LABELS,
  SERVICE_TYPE_LABELS,
  DAY_NAMES
} from '../models/provider.model';

@Component({
  selector: 'app-provider-admin',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './provider-admin.component.html',
  styleUrls: ['./provider-admin.component.css']
})
export class ProviderAdminComponent implements OnInit {
  providers: Provider[] = [];
  adminSearch = '';
  statusFilter: '' | 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' = '';
  loading = false;
  successMessage: string | null = null;
  errorMessage: string | null = null;

  // Modals state
  showProviderModal = false;
  showServicesModal = false;
  showAvailabilityModal = false;
  showDeleteConfirm = false;
  providerPendingDeletion: Provider | null = null;

  // Selected for edit
  editingProvider: Provider = this.getEmptyProvider();
  selectedProviderForServices: Provider | null = null;
  selectedProviderForAvailability: Provider | null = null;

  // New service form
  newService: ServiceOffering = {
    serviceType: 'OIL_CHANGE',
    basePrice: 150,
    pricePerKm: 0,
    estimatedDuration: 30,
    active: true
  };
  editingService: ServiceOffering | null = null;

  // Weekly availability slots
  weeklySlots: AvailabilitySlot[] = [];

  readonly typeLabels = PROVIDER_TYPE_LABELS;
  readonly serviceLabels = SERVICE_TYPE_LABELS;
  readonly dayNames = DAY_NAMES;

  readonly providerTypes: ProviderType[] = ['MECHANIC', 'TOWING', 'FUEL', 'EV_CHARGING', 'PARKING'];
  readonly serviceTypes: ServiceType[] = [
    'OIL_CHANGE',
    'TIRE_REPAIR',
    'TOWING_LOCAL',
    'TOWING_LONG',
    'BATTERY_JUMP',
    'EV_CHARGE_FAST',
    'EV_CHARGE_SLOW'
  ];

  constructor(public api: ProviderApiService) {}

  ngOnInit(): void {
    this.loadProviders();
  }

  loadProviders(): void {
    this.loading = true;
    this.api.getAllProviders().subscribe({
      next: data => {
        this.providers = data;
        this.loading = false;
      },
      error: () => {
        this.loading = false;
      }
    });
  }

  getEmptyProvider(): Provider {
    return {
      name: '',
      type: 'MECHANIC',
      description: '',
      phone: '',
      email: '',
      address: '',
      city: 'Tunis',
      status: 'ACTIVE',
      available: true,
      price: 100,
      services: [],
      availabilitySlots: []
    };
  }

  getDefaultWeeklySlots(): AvailabilitySlot[] {
    return Array.from({ length: 7 }, (_, index) => ({
      dayOfWeek: index + 1,
      openTime: '08:30',
      closeTime: '19:00',
      available24h: false
    }));
  }

  openCreateModal(): void {
    this.errorMessage = null;
    this.editingProvider = this.getEmptyProvider();
    this.weeklySlots = this.getDefaultWeeklySlots();
    this.showProviderModal = true;
  }

  openEditModal(p: Provider): void {
    this.errorMessage = null;
    this.editingProvider = JSON.parse(JSON.stringify(p));
    this.weeklySlots = p.availabilitySlots && p.availabilitySlots.length
      ? Array.from({ length: 7 }, (_, index) => {
          const existing = p.availabilitySlots!.find(slot => slot.dayOfWeek === index + 1);
          return existing ? { ...existing } : {
            dayOfWeek: index + 1,
            openTime: '08:30',
            closeTime: '19:00',
            available24h: false
          };
        })
      : this.getDefaultWeeklySlots();
    this.showProviderModal = true;
  }

  closeProviderModal(): void {
    this.showProviderModal = false;
  }

  saveProvider(): void {
    const validationError = this.validateProviderForm();
    if (validationError) {
      this.showError(validationError);
      return;
    }

    this.editingProvider.status = this.editingProvider.status || 'ACTIVE';
    this.editingProvider.available = this.editingProvider.status === 'ACTIVE'
      ? this.editingProvider.available !== false
      : false;
    this.editingProvider.availabilitySlots = this.weeklySlots;

    if (this.editingProvider.id) {
      this.api.updateProvider(this.editingProvider.id, this.editingProvider).pipe(
        // Provider PUT updates profile data; weekly availability is managed by its own endpoint.
        switchMap(() => this.api.setWeeklySlots(this.editingProvider.id!, this.weeklySlots))
      ).subscribe({
        next: () => {
          this.flashSuccess('Prestataire modifié avec succès');
          this.closeProviderModal();
          this.loadProviders();
        },
        error: () => this.showError('Les horaires n’ont pas pu être enregistrés. Réessayez.')
      });
    } else {
      this.api.createProvider(this.editingProvider).subscribe({
        next: () => {
          this.flashSuccess('Nouveau prestataire ajouté au catalogue');
          this.closeProviderModal();
          this.loadProviders();
        }
      });
    }
  }

  requestProviderDeletion(provider: Provider): void {
    this.providerPendingDeletion = provider;
    this.showDeleteConfirm = true;
  }

  cancelProviderDeletion(): void {
    this.showDeleteConfirm = false;
    this.providerPendingDeletion = null;
  }

  confirmProviderDeletion(): void {
    const id = this.providerPendingDeletion?.id;
    if (!id) return;
    this.api.deleteProvider(id).subscribe({
      next: () => {
        this.cancelProviderDeletion();
        this.flashSuccess('Prestataire supprimé');
        this.loadProviders();
      },
      error: () => this.showError('Le prestataire n’a pas pu être supprimé. Réessayez.')
    });
  }

  deactivateProvider(id?: number): void {
    if (!id) return;
    this.api.deactivateProvider(id).subscribe({
      next: () => {
        this.flashSuccess('Prestataire désactivé (statut INACTIVE)');
        this.loadProviders();
      }
    });
  }

  toggleProviderStatus(p: Provider): void {
    if (!p.id) return;
    const nextStatus: ProviderStatus = p.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    this.api.updateProviderStatus(p.id, nextStatus).subscribe({
      next: updated => {
        p.status = updated.status;
        p.available = updated.available;
        this.flashSuccess(nextStatus === 'ACTIVE'
          ? 'Prestataire activé'
          : 'Prestataire désactivé');
      },
      error: () => this.showError('Le statut n’a pas pu être mis à jour. Réessayez.')
    });
  }

  toggleAvailability(p: Provider): void {
    if (!p.id) {
      this.showError('Ce prestataire ne possède pas d’identifiant valide.');
      return;
    }
    const newAvail = !p.available;
    this.api.toggleAvailability(p.id, newAvail).subscribe({
      next: updated => {
        p.available = updated.available;
        this.flashSuccess(`Disponibilité de ${p.name} mise à jour: ${p.available ? 'En ligne' : 'Indisponible'}`);
      }
    });
  }

  // Services management
  openServicesModal(p: Provider): void {
    this.selectedProviderForServices = p;
    this.newService = {
      serviceType: 'OIL_CHANGE',
      basePrice: 150,
      pricePerKm: 0,
      estimatedDuration: 30,
      active: true
    };
    this.showServicesModal = true;
  }

  closeServicesModal(): void {
    this.showServicesModal = false;
    this.selectedProviderForServices = null;
    this.editingService = null;
    this.loadProviders();
  }

  addService(): void {
    if (!this.selectedProviderForServices?.id) return;
    this.api.addService(this.selectedProviderForServices.id, this.newService).subscribe({
      next: added => {
        if (!this.selectedProviderForServices!.services) {
          this.selectedProviderForServices!.services = [];
        }
        this.selectedProviderForServices!.services.push(added);
        this.flashSuccess('Offre de prestation ajoutée');
        this.newService = {
          serviceType: 'TIRE_REPAIR',
          basePrice: 100,
          pricePerKm: 0,
          estimatedDuration: 30,
          active: true
        };
      }
    });
  }

  removeService(serviceId?: number): void {
    if (!serviceId) return;
    this.api.deleteService(serviceId).subscribe({
      next: () => {
        if (this.selectedProviderForServices?.services) {
          this.selectedProviderForServices.services = this.selectedProviderForServices.services.filter(s => s.id !== serviceId);
        }
        this.flashSuccess('Prestation supprimée');
      }
    });
  }

  startServiceEdit(service: ServiceOffering): void {
    this.editingService = { ...service };
  }

  cancelServiceEdit(): void {
    this.editingService = null;
  }

  saveServiceEdit(): void {
    if (!this.editingService?.id) return;
    this.api.updateService(this.editingService.id, this.editingService).subscribe({
      next: updated => {
        const services = this.selectedProviderForServices?.services;
        if (services) {
          const index = services.findIndex(service => service.id === updated.id);
          if (index !== -1) services[index] = updated;
        }
        this.flashSuccess('Prestation modifiée avec succès');
        this.editingService = null;
      },
      error: () => this.showError('La prestation n’a pas pu être modifiée. Réessayez.')
    });
  }

  // Availability management
  openAvailabilityModal(p: Provider): void {
    this.selectedProviderForAvailability = p;
    // Prepare 7 days
    const existing = p.availabilitySlots || [];
    this.weeklySlots = [];
    for (let day = 1; day <= 7; day++) {
      const match = existing.find(s => s.dayOfWeek === day);
      if (match) {
        this.weeklySlots.push({ ...match });
      } else {
        this.weeklySlots.push({
          dayOfWeek: day,
          openTime: '08:30',
          closeTime: '19:00',
          available24h: false
        });
      }
    }
    this.showAvailabilityModal = true;
  }

  closeAvailabilityModal(): void {
    this.showAvailabilityModal = false;
    this.selectedProviderForAvailability = null;
    this.loadProviders();
  }

  saveAvailability(): void {
    if (!this.selectedProviderForAvailability?.id) return;
    this.api.setWeeklySlots(this.selectedProviderForAvailability.id, this.weeklySlots).subscribe({
      next: slots => {
        this.selectedProviderForAvailability!.availabilitySlots = slots;
        this.flashSuccess('Grille horaire mise à jour avec succès');
        this.closeAvailabilityModal();
      },
      error: () => this.showError('Les horaires n’ont pas pu être enregistrés. Réessayez.')
    });
  }

  getAvailableCount(): number {
    return this.providers.filter(p => p.available && p.status === 'ACTIVE').length;
  }

  getMechanicsCount(): number {
    return this.providers.filter(p => p.type === 'MECHANIC').length;
  }

  getTowingCount(): number {
    return this.providers.filter(p => p.type === 'TOWING').length;
  }

  getFilteredProviders(): Provider[] {
    const query = this.adminSearch.trim().toLowerCase();
    return this.providers.filter(provider => {
      const matchesStatus = !this.statusFilter || provider.status === this.statusFilter;
      const matchesQuery = !query ||
        provider.name.toLowerCase().includes(query) ||
        (provider.city || '').toLowerCase().includes(query) ||
        (provider.phone || '').toLowerCase().includes(query);
      return matchesStatus && matchesQuery;
    });
  }

  resetAdminFilters(): void {
    this.adminSearch = '';
    this.statusFilter = '';
  }

  private flashSuccess(msg: string): void {
    this.successMessage = msg;
    this.errorMessage = null;
    setTimeout(() => {
      this.successMessage = null;
    }, 4000);
  }

  private showError(msg: string): void {
    this.errorMessage = msg;
    this.successMessage = null;
  }

  private validateProviderForm(): string | null {
    const provider = this.editingProvider;
    const name = provider.name?.trim() || '';
    if (!provider.city?.trim()) return 'La ville est obligatoire.';
    if (!provider.phone?.trim()) return 'Le téléphone est obligatoire.';
    if (name.length < 2) return 'Le nom du prestataire doit contenir au moins 2 caractères.';
    if (!provider.type) return 'Sélectionnez une catégorie de prestataire.';
    if (provider.email && !/^\S+@\S+\.\S+$/.test(provider.email.trim())) {
      return 'Saisissez une adresse email valide.';
    }
    if (provider.phone && !/^(\+216\s?)?[2459]\d{7}$/.test(provider.phone.replace(/[\s-]/g, ''))) {
      return 'Saisissez un numéro tunisien valide.';
    }
    if (provider.price == null || provider.price < 0) return 'Le prix de départ doit être positif.';
    if ((provider.latitude == null) !== (provider.longitude == null)) {
      return 'La latitude et la longitude doivent être renseignées ensemble.';
    }
    if (provider.latitude != null && (provider.latitude < -90 || provider.latitude > 90)) {
      return 'La latitude doit être comprise entre -90 et 90.';
    }
    if (provider.longitude != null && (provider.longitude < -180 || provider.longitude > 180)) {
      return 'La longitude doit être comprise entre -180 et 180.';
    }
    for (const slot of this.weeklySlots) {
      if (!slot.available24h && (!slot.openTime || !slot.closeTime || slot.openTime === slot.closeTime)) {
        return `Les horaires du ${this.dayNames[slot.dayOfWeek]} sont invalides.`;
      }
    }
    provider.name = name;
    provider.email = provider.email?.trim() || '';
    provider.phone = provider.phone?.trim() || '';
    return null;
  }
}
