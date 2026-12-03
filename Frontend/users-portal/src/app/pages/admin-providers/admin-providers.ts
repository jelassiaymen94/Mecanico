import { DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  AdminAvailabilitySlot,
  AdminPlatformApi,
  AdminProvider,
  AdminServiceOffering,
} from '../../core/admin-platform-api.service';
import { ToastService } from '../../core/toast.service';

@Component({
  selector: 'app-admin-providers',
  imports: [FormsModule, DecimalPipe],
  templateUrl: './admin-providers.html',
})
export class AdminProvidersComponent implements OnInit {
  private readonly api = inject(AdminPlatformApi);
  private readonly toast = inject(ToastService);

  readonly providers = signal<AdminProvider[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly modalOpen = signal(false);
  readonly servicesModalOpen = signal(false);
  readonly hoursModalOpen = signal(false);
  readonly saving = signal(false);

  readonly editingId = signal<number | null>(null);
  readonly editingServiceId = signal<number | null>(null);
  readonly selectedProvider = signal<AdminProvider | null>(null);
  readonly providerServices = signal<AdminServiceOffering[]>([]);

  readonly dayNames: Record<number, string> = {
    1: 'Monday',
    2: 'Tuesday',
    3: 'Wednesday',
    4: 'Thursday',
    5: 'Friday',
    6: 'Saturday',
    7: 'Sunday',
  };

  readonly serviceTypes = [
    'OIL_CHANGE',
    'TIRE_REPAIR',
    'TOWING_LOCAL',
    'TOWING_LONG',
    'BATTERY_JUMP',
    'EV_CHARGE_FAST',
    'EV_CHARGE_SLOW',
  ];

  searchQuery = '';
  filterType = '';
  filterStatus = '';
  filterCity = '';

  newUserId = '';
  newName = '';
  newType: AdminProvider['type'] = 'MECHANIC';
  newEmail = '';
  newDescription = '';
  newCity = 'Tunis';
  newAddress = '';
  newPhone = '+216 20 000 000';
  newLatitude = 36.8065;
  newLongitude = 10.1815;
  newPrice = 120;
  newStatus: AdminProvider['status'] = 'ACTIVE';
  newAvailable = true;
  weeklySlots: AdminAvailabilitySlot[] = this.defaultWeeklySlots();

  // Add/Edit service form
  svcType = 'OIL_CHANGE';
  svcBasePrice = 150;
  svcPricePerKm = 0;
  svcDuration = 30;
  svcActive = true;

  readonly filteredProviders = computed(() => {
    let list = this.providers();
    if (this.filterStatus) {
      list = list.filter((p) => p.status === this.filterStatus);
    }
    return list;
  });

  readonly availableCount = computed(() => this.providers().filter((p) => p.available).length);
  readonly mechanicsCount = computed(() => this.providers().filter((p) => p.type === 'MECHANIC').length);
  readonly towingCount = computed(() => this.providers().filter((p) => p.type === 'TOWING').length);

  ngOnInit(): void {
    this.load();
  }

  private defaultWeeklySlots(): AdminAvailabilitySlot[] {
    return Array.from({ length: 7 }, (_, i) => ({
      dayOfWeek: i + 1,
      openTime: '08:30',
      closeTime: '19:00',
      available24h: false,
    }));
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.api
      .listProviders({
        query: this.searchQuery || undefined,
        type: this.filterType || undefined,
        city: this.filterCity || undefined,
      })
      .subscribe({
        next: (list) => {
          this.providers.set(list ?? []);
          this.loading.set(false);
        },
        error: () => {
          this.loading.set(false);
          this.error.set('Could not load providers from provider-service.');
        },
      });
  }

  resetFilters(): void {
    this.searchQuery = '';
    this.filterType = '';
    this.filterStatus = '';
    this.filterCity = '';
    this.load();
  }

  openCreate(): void {
    this.editingId.set(null);
    this.newUserId = '';
    this.newName = '';
    this.newType = 'MECHANIC';
    this.newEmail = '';
    this.newDescription = '';
    this.newCity = 'Tunis';
    this.newAddress = '';
    this.newPhone = '+216 20 000 000';
    this.newLatitude = 36.8065;
    this.newLongitude = 10.1815;
    this.newPrice = 120;
    this.newStatus = 'ACTIVE';
    this.newAvailable = true;
    this.weeklySlots = this.defaultWeeklySlots();
    this.modalOpen.set(true);
  }

  openEdit(p: AdminProvider): void {
    this.editingId.set(p.id);
    this.newUserId = p.userId ?? '';
    this.newName = p.name;
    this.newType = p.type;
    this.newEmail = p.email ?? '';
    this.newDescription = p.description ?? '';
    this.newCity = p.city ?? 'Tunis';
    this.newAddress = p.address ?? '';
    this.newPhone = p.phone ?? '';
    this.newLatitude = p.latitude ?? 36.8065;
    this.newLongitude = p.longitude ?? 10.1815;
    this.newPrice = p.price ?? 120;
    this.newStatus = p.status ?? 'ACTIVE';
    this.newAvailable = p.available ?? true;
    this.weeklySlots = this.mapSlots(p.availabilitySlots);
    this.modalOpen.set(true);
  }

  openHours(p: AdminProvider): void {
    this.selectedProvider.set(p);
    this.weeklySlots = this.mapSlots(p.availabilitySlots);
    this.hoursModalOpen.set(true);
  }

  saveHoursOnly(): void {
    const p = this.selectedProvider();
    if (!p) return;
    this.saving.set(true);
    this.api.setWeeklyAvailability(p.id, this.weeklySlots).subscribe({
      next: () => {
        this.saving.set(false);
        this.hoursModalOpen.set(false);
        this.toast.success(`Weekly schedule updated for ${p.name}`);
        this.load();
      },
      error: () => {
        this.saving.set(false);
        this.toast.error('Failed to update weekly schedule');
      },
    });
  }

  private mapSlots(existingSlots?: AdminAvailabilitySlot[]): AdminAvailabilitySlot[] {
    return Array.from({ length: 7 }, (_, i) => {
      const existing = existingSlots?.find((s) => s.dayOfWeek === i + 1);
      return existing
        ? {
            dayOfWeek: existing.dayOfWeek,
            openTime: existing.openTime?.slice(0, 5) ?? '08:30',
            closeTime: existing.closeTime?.slice(0, 5) ?? '19:00',
            available24h: existing.available24h ?? false,
          }
        : { dayOfWeek: i + 1, openTime: '08:30', closeTime: '19:00', available24h: false };
    });
  }

  openServices(p: AdminProvider): void {
    this.selectedProvider.set(p);
    this.editingServiceId.set(null);
    this.svcType = 'OIL_CHANGE';
    this.svcBasePrice = 150;
    this.svcPricePerKm = 0;
    this.svcDuration = 30;
    this.svcActive = true;
    this.servicesModalOpen.set(true);
    this.api.getProviderServices(p.id).subscribe({
      next: (list) => this.providerServices.set(list ?? []),
      error: () => this.providerServices.set(p.services ?? []),
    });
  }

  editService(s: AdminServiceOffering): void {
    this.editingServiceId.set(s.id ?? null);
    this.svcType = s.serviceType;
    this.svcBasePrice = s.basePrice ?? 120;
    this.svcPricePerKm = s.pricePerKm ?? 0;
    this.svcDuration = s.estimatedDuration ?? 30;
    this.svcActive = s.active ?? true;
  }

  saveService(): void {
    const p = this.selectedProvider();
    if (!p) return;
    this.saving.set(true);
    const payload: AdminServiceOffering = {
      serviceType: this.svcType,
      basePrice: Number(this.svcBasePrice),
      pricePerKm: Number(this.svcPricePerKm || 0),
      estimatedDuration: Number(this.svcDuration || 30),
      active: this.svcActive,
    };
    const svcId = this.editingServiceId();
    const obs = svcId
      ? this.api.updateProviderService(svcId, payload)
      : this.api.addProviderService(p.id, payload);

    obs.subscribe({
      next: () => {
        this.saving.set(false);
        this.editingServiceId.set(null);
        this.toast.success(svcId ? 'Service updated' : 'Service offering added');
        this.openServices(p);
        this.load();
      },
      error: () => {
        this.saving.set(false);
        this.toast.error('Failed to save service');
      },
    });
  }

  removeService(serviceId?: number): void {
    const p = this.selectedProvider();
    if (!p || !serviceId) return;
    this.api.deleteProviderService(serviceId).subscribe({
      next: () => {
        this.toast.success('Service offering deleted');
        this.openServices(p);
        this.load();
      },
      error: () => this.toast.error('Failed to delete service'),
    });
  }

  toggleAvailability(p: AdminProvider): void {
    this.api.toggleProviderAvailability(p.id, !p.available).subscribe({
      next: () => {
        this.toast.success(`${p.name} availability updated`);
        this.load();
      },
      error: () => this.toast.error('Failed to update availability'),
    });
  }

  setStatus(p: AdminProvider, status: string): void {
    this.api.updateProviderStatus(p.id, status).subscribe({
      next: () => {
        this.toast.success(`${p.name} status set to ${status}`);
        this.load();
      },
      error: () => this.toast.error('Failed to update status'),
    });
  }

  remove(p: AdminProvider): void {
    if (!confirm(`Delete provider "${p.name}"?`)) return;
    this.api.deleteProvider(p.id).subscribe({
      next: () => {
        this.toast.success(`${p.name} deleted`);
        this.load();
      },
      error: () => this.toast.error('Failed to delete provider'),
    });
  }

  save(): void {
    if (!this.newName.trim()) return;
    this.saving.set(true);
    const payload: Partial<AdminProvider> = {
      userId: this.newUserId.trim() || undefined,
      name: this.newName.trim(),
      type: this.newType,
      email: this.newEmail.trim() || undefined,
      description: this.newDescription.trim() || undefined,
      city: this.newCity.trim(),
      address: this.newAddress.trim() || undefined,
      latitude: Number(this.newLatitude),
      longitude: Number(this.newLongitude),
      phone: this.newPhone.trim() || undefined,
      price: Number(this.newPrice || 100),
      status: this.newStatus,
      available: this.newStatus === 'ACTIVE' ? this.newAvailable : false,
      availabilitySlots: this.weeklySlots,
    };

    const id = this.editingId();
    if (id) {
      this.api.updateProvider(id, payload).subscribe({
        next: () => {
          this.api.setWeeklyAvailability(id, this.weeklySlots).subscribe({
            next: () => {
              this.saving.set(false);
              this.modalOpen.set(false);
              this.toast.success('Provider & weekly schedule updated');
              this.load();
            },
            error: () => {
              this.saving.set(false);
              this.modalOpen.set(false);
              this.toast.success('Provider updated');
              this.load();
            },
          });
        },
        error: () => {
          this.saving.set(false);
          this.toast.error('Failed to update provider');
        },
      });
    } else {
      this.api.createProvider(payload).subscribe({
        next: () => {
          this.saving.set(false);
          this.modalOpen.set(false);
          this.toast.success('Provider created with weekly schedule');
          this.load();
        },
        error: () => {
          this.saving.set(false);
          this.toast.error('Failed to create provider');
        },
      });
    }
  }
}
