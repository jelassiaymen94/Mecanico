import { DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  AdminBillingStats,
  AdminInvoice,
  AdminPlatformApi,
  AdminProvider,
  AdminServiceRequest,
} from '../../core/admin-platform-api.service';
import { User } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { UsersApi } from '../../core/users-api.service';

type ServiceOption = {
  value: string;
  label: string;
  base: number;
  icon: string;
};

type UrgencyOption = {
  value: 'LOW' | 'MEDIUM' | 'HIGH';
  label: string;
  subtitle: string;
  surcharge: number;
};

@Component({
  selector: 'app-admin-billing',
  imports: [FormsModule, DecimalPipe],
  templateUrl: './admin-billing.html',
  styleUrl: './admin-billing.scss',
})
export class AdminBillingComponent implements OnInit {
  private readonly api = inject(AdminPlatformApi);
  private readonly usersApi = inject(UsersApi);
  private readonly toast = inject(ToastService);

  readonly stats = signal<AdminBillingStats | null>(null);
  readonly invoices = signal<AdminInvoice[]>([]);
  readonly users = signal<User[]>([]);
  readonly providers = signal<AdminProvider[]>([]);
  readonly serviceRequests = signal<AdminServiceRequest[]>([]);
  readonly activePlan = signal<'FREE' | 'SILVER' | 'GOLD'>('FREE');
  readonly activeDiscount = signal(0);
  readonly latestQuote = signal<{ id: number; estimatedTotal: number } | null>(null);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly subSaving = signal(false);
  readonly activeView = signal<'invoices' | 'simulator'>('invoices');
  readonly error = signal('');

  keyword = '';
  status = 'ALL';

  // Quote & Bill Simulator state
  selectedDriverId = 0;
  selectedProviderId = 0;
  serviceType = 'TOW';
  urgency: 'LOW' | 'MEDIUM' | 'HIGH' = 'HIGH';
  pickupDistanceKm = 18;
  basePrice = 70;
  commissionRate = 10;
  promoCode = '';
  appliedPromo = '';
  requestId = Math.floor(2000 + Math.random() * 7000);

  readonly serviceOptions: ServiceOption[] = [
    { value: 'TOW', label: 'Towing', base: 70, icon: 'bi-truck' },
    { value: 'MECHANIC', label: 'Mechanic', base: 50, icon: 'bi-wrench' },
    { value: 'FUEL', label: 'Fuel', base: 25, icon: 'bi-fuel-pump' },
    { value: 'EV_CHARGE', label: 'EV Charge', base: 40, icon: 'bi-lightning-charge' },
    { value: 'STORAGE', label: 'Storage', base: 30, icon: 'bi-p-square' },
  ];

  readonly urgencyOptions: UrgencyOption[] = [
    { value: 'LOW', label: 'Standard', subtitle: 'Scheduled (+0 TND)', surcharge: 0 },
    { value: 'MEDIUM', label: 'Priority', subtitle: '< 45 min (+15 TND)', surcharge: 15 },
    { value: 'HIGH', label: 'Urgent', subtitle: 'Highway / Night (+30 TND)', surcharge: 30 },
  ];

  readonly userMap = computed(() => {
    const map = new Map<number, string>();
    for (const u of this.users()) map.set(u.id, u.fullName);
    return map;
  });

  readonly providerMap = computed(() => {
    const map = new Map<number, string>();
    for (const p of this.providers()) map.set(p.id, p.name);
    return map;
  });

  ngOnInit(): void {
    this.load();
    this.loadDirectory();
  }

  loadDirectory(): void {
    this.usersApi.searchUsers({ page: 0, size: 50 }).subscribe({
      next: (res) => {
        const list = res.content ?? [];
        this.users.set(list);
        if (list.length && this.selectedDriverId === 0) {
          const driver = list.find((u) => u.role === 'DRIVER') ?? list[0];
          this.onDriverSelect(driver.id);
        }
      },
      error: () => undefined,
    });

    this.api.listProviders().subscribe({
      next: (list) => {
        this.providers.set(list ?? []);
        if (list?.length && this.selectedProviderId === 0) {
          const tow = list.find((p) => p.type === 'TOWING') ?? list[0];
          this.onProviderSelect(tow.id);
        }
      },
      error: () => undefined,
    });

    this.api.listRequests().subscribe({
      next: (res) => this.serviceRequests.set(res.content ?? []),
      error: () => undefined,
    });
  }

  onDriverSelect(userId: number): void {
    this.selectedDriverId = Number(userId);
    if (!this.selectedDriverId) return;
    this.api.getActiveSubscription(this.selectedDriverId).subscribe({
      next: (sub) => {
        this.activePlan.set(sub.plan);
        this.activeDiscount.set(sub.discountPercent ?? 0);
      },
      error: () => {
        this.activePlan.set('FREE');
        this.activeDiscount.set(0);
      },
    });
  }

  onProviderSelect(providerId: number): void {
    this.selectedProviderId = Number(providerId);
    const prov = this.providers().find((p) => p.id === this.selectedProviderId);
    if (prov) {
      this.basePrice = Number(prov.price ?? 70);
      this.serviceType = prov.type === 'TOWING' ? 'TOW' : prov.type;
    }
  }

  selectServiceOption(opt: ServiceOption): void {
    this.serviceType = opt.value;
    this.basePrice = opt.base;
  }

  selectUrgency(urg: 'LOW' | 'MEDIUM' | 'HIGH'): void {
    this.urgency = urg;
  }

  applyPromo(): void {
    this.appliedPromo = this.promoCode.trim().toUpperCase();
    if (this.appliedPromo) {
      this.toast.info(`Promo code ${this.appliedPromo} applied to estimate`);
    }
  }

  distanceFee(): number {
    return Math.round(Math.max(0, Number(this.pickupDistanceKm || 0)) * 2.5 * 100) / 100;
  }

  urgencySurcharge(): number {
    return this.urgencyOptions.find((u) => u.value === this.urgency)?.surcharge ?? 0;
  }

  promoPercent(): number {
    if (this.appliedPromo === 'VIP20') return 20;
    if (this.appliedPromo === 'MECANICO10') return 10;
    return 0;
  }

  estimatedTotal(): number {
    const gross = Number(this.basePrice || 0) + this.distanceFee() + this.urgencySurcharge();
    const totalDiscountPct = Math.min(50, this.activeDiscount() + this.promoPercent());
    return Math.round(gross * (1 - totalDiscountPct / 100) * 100) / 100;
  }

  onRequestSelect(reqId: string): void {
    const id = Number(reqId);
    if (!id) return;
    this.requestId = id;
    const req = this.serviceRequests().find((r) => r.id === id);
    if (req?.providerId) {
      this.onProviderSelect(req.providerId);
    }
  }

  openCreateView(): void {
    this.requestId = Math.floor(2000 + Math.random() * 7000);
    this.latestQuote.set(null);
    this.activeView.set('simulator');
  }

  generateQuoteOnly(): void {
    if (!this.selectedProviderId) {
      this.toast.error('Please select a provider.');
      return;
    }
    this.saving.set(true);
    const reqId = Number(this.requestId || Date.now() % 100000);
    this.api
      .createQuote({
        requestId: reqId,
        providerId: Number(this.selectedProviderId),
        serviceType: this.serviceType,
        distanceKm: Number(this.pickupDistanceKm || 0),
        urgency: this.urgency,
        basePrice: Number(this.basePrice || 50),
        promoCode: (this.appliedPromo || this.promoCode.trim()) || undefined,
      })
      .subscribe({
        next: (quote) => {
          this.saving.set(false);
          this.latestQuote.set(quote);
          this.toast.success(`Official Quote #${quote.id} generated (${quote.estimatedTotal} TND)`);
        },
        error: () => {
          this.saving.set(false);
          this.toast.error('Failed to generate quote.');
        },
      });
  }

  createBill(): void {
    if (!this.selectedDriverId || !this.selectedProviderId) {
      this.toast.error('Please select both a driver and a provider.');
      return;
    }
    this.saving.set(true);
    const reqId = Number(this.requestId || Date.now() % 100000);
    this.api
      .createQuote({
        requestId: reqId,
        providerId: Number(this.selectedProviderId),
        serviceType: this.serviceType,
        distanceKm: Number(this.pickupDistanceKm || 0),
        urgency: this.urgency,
        basePrice: Number(this.basePrice || 50),
        promoCode: (this.appliedPromo || this.promoCode.trim()) || undefined,
      })
      .subscribe({
        next: (quote) => {
          this.latestQuote.set(quote);
          this.submitInvoice(reqId, quote.id, quote.estimatedTotal);
        },
        error: () => {
          this.submitInvoice(reqId, undefined, this.estimatedTotal());
        },
      });
  }

  private submitInvoice(reqId: number, quoteId: number | undefined, subtotal: number): void {
    this.api
      .createInvoice({
        requestId: reqId,
        driverId: Number(this.selectedDriverId),
        providerId: Number(this.selectedProviderId),
        quoteId,
        subtotal: Number(subtotal || this.estimatedTotal()),
        commissionRate: Number(this.commissionRate || 10) / 100,
      })
      .subscribe({
        next: (created) => {
          this.saving.set(false);
          this.activeView.set('invoices');
          this.toast.success(
            `Bill FAC-2026-${String(created.id).padStart(3, '0')} created (${created.total} TND)`,
          );
          this.load();
        },
        error: () => {
          this.saving.set(false);
          this.toast.error('Failed to create bill (check request ID uniqueness).');
        },
      });
  }

  activatePlan(plan: 'FREE' | 'SILVER' | 'GOLD'): void {
    if (!this.selectedDriverId) {
      this.toast.error('Select a driver first.');
      return;
    }
    const fees: Record<'FREE' | 'SILVER' | 'GOLD', number> = { FREE: 0, SILVER: 29, GOLD: 59 };
    this.subSaving.set(true);
    this.api
      .createSubscription({
        userId: Number(this.selectedDriverId),
        userType: 'CLIENT',
        plan,
        monthlyFee: fees[plan],
        autoRenew: true,
      })
      .subscribe({
        next: (sub) => {
          this.subSaving.set(false);
          this.activePlan.set(sub.plan);
          this.activeDiscount.set(sub.discountPercent ?? 0);
          this.toast.success(`Roadside Pass ${sub.plan} activated (${sub.discountPercent}% discount)`);
        },
        error: () => {
          this.subSaving.set(false);
          this.toast.error('Failed to update subscription plan.');
        },
      });
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.api.getBillingStats().subscribe({
      next: (s) => this.stats.set(s),
      error: () => undefined,
    });
    this.api.searchInvoices(this.keyword, this.status).subscribe({
      next: (res) => {
        this.invoices.set(res.content ?? []);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.error.set('Could not load invoices from billing-service.');
      },
    });
  }

  pay(inv: AdminInvoice): void {
    this.api.payInvoice(inv.id).subscribe({
      next: () => {
        this.toast.success(`Invoice #${inv.id} marked PAID`);
        this.load();
      },
      error: () => this.toast.error('Cannot pay this invoice'),
    });
  }

  refund(inv: AdminInvoice): void {
    this.api.refundInvoice(inv.id).subscribe({
      next: () => {
        this.toast.success(`Invoice #${inv.id} refunded`);
        this.load();
      },
      error: () => this.toast.error('Cannot refund this invoice'),
    });
  }

  cancel(inv: AdminInvoice): void {
    this.api.cancelInvoice(inv.id).subscribe({
      next: () => {
        this.toast.success(`Invoice #${inv.id} cancelled`);
        this.load();
      },
      error: () => this.toast.error('Cannot cancel this invoice'),
    });
  }

  pdf(inv: AdminInvoice): void {
    this.api.downloadInvoicePdf(inv.id).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `FAC-2026-${String(inv.id).padStart(3, '0')}.pdf`;
        a.click();
        window.URL.revokeObjectURL(url);
      },
      error: () => this.toast.error('PDF generation failed'),
    });
  }
}
