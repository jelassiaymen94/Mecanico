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
import { UserSubscriptionStateService } from '../../core/user-subscription-state.service';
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
  private readonly subState = inject(UserSubscriptionStateService);

  readonly stats = signal<AdminBillingStats | null>(null);
  readonly invoices = signal<AdminInvoice[]>([]);
  readonly users = signal<User[]>([]);
  readonly providers = signal<AdminProvider[]>([]);
  readonly serviceRequests = signal<AdminServiceRequest[]>([]);
  readonly activePlan = signal<'FREE' | 'SILVER' | 'GOLD'>('FREE');
  readonly activeDiscount = signal(0);
  readonly activeLoyaltyPoints = signal(0);
  readonly activeReservedPoints = signal(0);
  readonly activeAvailablePoints = signal(0);
  readonly activeEndDate = signal<string | null>(null);
  readonly activeRemainingDays = signal<number | null>(null);
  readonly activeSubscriptionId = signal<number | null>(null);
  readonly pendingPlan = signal<'FREE' | 'SILVER' | 'GOLD' | null>(null);
  readonly latestQuote = signal<{ id: number; estimatedTotal: number } | null>(null);

  // Subscription Checkout Modal state (never persists full card number or CVV)
  useSubPoints = false;
  subRedeemPoints = 0;
  adminOverride = false;
  paymentMethod: 'EDINAR' | 'ZITOUNA' | 'BH' | 'BNA' | 'VISA_MASTERCARD' = 'EDINAR';
  cardHolder = '';
  cardNumber = '';
  cardExpiry = '';
  cardCvv = '';

  readonly paymentMethods: { id: 'EDINAR' | 'ZITOUNA' | 'BH' | 'BNA' | 'VISA_MASTERCARD'; label: string }[] = [
    { id: 'EDINAR', label: 'e-Dinar' },
    { id: 'ZITOUNA', label: 'Zitouna' },
    { id: 'BH', label: 'BH' },
    { id: 'BNA', label: 'BNA' },
    { id: 'VISA_MASTERCARD', label: 'Visa / Mastercard' },
  ];
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly subSaving = signal(false);
  readonly activeView = signal<'invoices' | 'simulator'>('invoices');
  readonly error = signal('');
  readonly providerError = signal('');

  keyword = '';
  status = 'ALL';
  readonly keywordSignal = signal('');
  readonly statusSignal = signal('ALL');
  readonly filterProviderId = signal(0);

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
  redeemPoints = 0;
  exportProviderId = 0;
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
    const map = new Map<number, string>([
      [101, 'Garage Express Tunis — Charguia 2'],
      [102, 'SOS Remorquage Ariana'],
    ]);
    for (const p of this.providers()) map.set(p.id, p.name);
    return map;
  });

  readonly filteredInvoices = computed(() => {
    const kw = this.keywordSignal().trim().toLowerCase();
    const st = this.statusSignal();
    const provId = Number(this.filterProviderId() || 0);
    const uMap = this.userMap();
    const pMap = this.providerMap();

    return this.invoices().filter((inv) => {
      if (st && st !== 'ALL' && inv.status !== st) return false;
      if (provId > 0 && Number(inv.providerId) !== provId) return false;
      if (!kw) return true;

      const prefix = inv.status === 'REFUNDED' ? 'av' : 'fac';
      const ref = `${prefix}-2026-${String(inv.id).padStart(3, '0')}`;
      const origRef = `fac-2026-${String(inv.id).padStart(3, '0')}`;
      const driverName = (uMap.get(inv.driverId) || 'Client Mecanico').toLowerCase();
      const providerName = (pMap.get(inv.providerId) || 'Garage Partenaire Mecanico').toLowerCase();
      const statusText = (inv.status || '').toLowerCase();

      return (
        ref.includes(kw) ||
        origRef.includes(kw) ||
        driverName.includes(kw) ||
        providerName.includes(kw) ||
        statusText.includes(kw)
      );
    });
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
        const items = (list ?? []).map((p) => ({
          ...p,
          name: this.fixMojibake(p.name),
          city: p.city ? this.fixMojibake(p.city) : p.city,
        }));
        this.providers.set(items);
        if (items.length === 0) {
          this.providerError.set('No providers found in provider-service.');
        } else {
          this.providerError.set('');
          if (this.selectedProviderId === 0) {
            const tow = items.find((p) => p.type === 'TOWING') ?? items[0];
            this.onProviderSelect(tow.id);
          }
        }
      },
      error: () => {
        this.providers.set([]);
        this.providerError.set('Unable to load providers (is provider-service running on port 8088?).');
      },
    });

    this.api.listRequests().subscribe({
      next: (res) => this.serviceRequests.set(res.content ?? []),
      error: () => undefined,
    });
  }

  fixMojibake(text: string): string {
    if (!text || (!text.includes('Ã') && !text.includes('Â'))) return text;
    try {
      const bytes = Uint8Array.from(text, (ch) => ch.charCodeAt(0) & 0xff);
      return new TextDecoder('utf-8').decode(bytes);
    } catch {
      return text;
    }
  }

  onDriverSelect(userId: number): void {
    this.selectedDriverId = Number(userId);
    this.redeemPoints = 0;
    if (!this.selectedDriverId) return;
    this.api.getActiveSubscription(this.selectedDriverId).subscribe({
      next: (sub) => {
        const total = sub.loyaltyPoints ?? 0;
        const cost = sub.plan === 'GOLD' ? 1180 : sub.plan === 'SILVER' ? 580 : 0;
        const reserved = sub.reservedPoints ?? Math.min(total, cost);
        const available = sub.availablePoints ?? Math.max(0, total - reserved);
        this.activePlan.set(sub.plan);
        this.activeDiscount.set(sub.discountPercent ?? 0);
        this.activeLoyaltyPoints.set(total);
        this.activeReservedPoints.set(reserved);
        this.activeAvailablePoints.set(available);
        this.activeEndDate.set(sub.endDate ?? null);
        this.activeRemainingDays.set(sub.remainingDays ?? null);
        this.activeSubscriptionId.set(sub.id ?? null);
        this.subState.syncIfCurrentUser(this.selectedDriverId, sub);
      },
      error: () => {
        this.activePlan.set('FREE');
        this.activeDiscount.set(0);
        this.activeLoyaltyPoints.set(0);
        this.activeReservedPoints.set(0);
        this.activeAvailablePoints.set(0);
        this.activeEndDate.set(null);
        this.activeRemainingDays.set(null);
        this.activeSubscriptionId.set(null);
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

  loyaltyPointsDiscount(): number {
    const pts = Math.min(Math.max(0, Number(this.redeemPoints || 0)), this.activeAvailablePoints());
    return Math.round(pts * 0.05 * 100) / 100;
  }

  estimatedTotal(): number {
    const gross = Number(this.basePrice || 0) + this.distanceFee() + this.urgencySurcharge();
    const totalDiscountPct = Math.min(50, this.activeDiscount() + this.promoPercent());
    const afterPct = gross * (1 - totalDiscountPct / 100);
    return Math.max(0, Math.round((afterPct - this.loyaltyPointsDiscount()) * 100) / 100);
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
          this.toast.success(`Official quote generated (${quote.estimatedTotal} TND)`);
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
    const redeemable = Math.min(Math.max(0, Math.floor(Number(this.redeemPoints || 0))), this.activeAvailablePoints());
    this.api
      .createInvoice({
        requestId: reqId,
        driverId: Number(this.selectedDriverId),
        providerId: Number(this.selectedProviderId),
        quoteId,
        subtotal: Number(subtotal || this.estimatedTotal()),
        commissionRate: Number(this.commissionRate || 10) / 100,
        redeemPoints: redeemable > 0 ? redeemable : undefined,
      })
      .subscribe({
        next: (created) => {
          this.saving.set(false);
          this.redeemPoints = 0;
          this.activeView.set('invoices');
          this.toast.success(
            `Bill FAC-2026-${String(created.id).padStart(3, '0')} created (${created.total} TND)`,
          );
          if (this.selectedDriverId) {
            this.onDriverSelect(this.selectedDriverId);
          }
          this.load();
        },
        error: () => {
          this.saving.set(false);
          this.toast.error('Failed to create bill (check request ID uniqueness).');
        },
      });
  }

  nextTierTarget(): number {
    return 2500;
  }

  nextTierLabel(): string {
    const pts = this.activeLoyaltyPoints();
    if (pts >= 2500) return 'Maximum loyalty balance reached (2500 / 2500 pts)';
    if (pts >= 1180) {
      return `1 Free GOLD Month unlocked · ${Math.max(0, 2500 - pts)} pts until max cap`;
    }
    if (pts >= 580) {
      return `${Math.max(0, 1180 - pts)} pts for 1 Free GOLD Month`;
    }
    return `${Math.max(0, 580 - pts)} pts for 1 Free SILVER Month`;
  }

  loyaltyProgressPercent(): number {
    const pts = Math.min(2500, Math.max(0, this.activeLoyaltyPoints()));
    return Math.min(100, Math.round((pts / 2500) * 100));
  }

  planMonthlyFee(plan: 'FREE' | 'SILVER' | 'GOLD'): number {
    const fees: Record<'FREE' | 'SILVER' | 'GOLD', number> = { FREE: 0, SILVER: 29, GOLD: 59 };
    return fees[plan];
  }

  planDiscount(plan: 'FREE' | 'SILVER' | 'GOLD'): number {
    const discounts: Record<'FREE' | 'SILVER' | 'GOLD', number> = { FREE: 0, SILVER: 5, GOLD: 15 };
    return discounts[plan];
  }

  newCycleEndDate(): string {
    const d = new Date();
    d.setMonth(d.getMonth() + 1);
    return d.toISOString().slice(0, 10);
  }

  reservedProgressPercent(): number {
    return Math.min(100, (Math.min(2500, Math.max(0, this.activeReservedPoints())) / 2500) * 100);
  }

  availableProgressPercent(): number {
    const avail = Math.min(Math.max(0, this.activeAvailablePoints()), Math.max(0, 2500 - this.activeReservedPoints()));
    return Math.min(100, (avail / 2500) * 100);
  }

  planRank(plan: 'FREE' | 'SILVER' | 'GOLD'): number {
    return plan === 'GOLD' ? 2 : plan === 'SILVER' ? 1 : 0;
  }

  isPlanDowngradeLocked(targetPlan: 'FREE' | 'SILVER' | 'GOLD'): boolean {
    const current = this.activePlan();
    if (this.planRank(targetPlan) >= this.planRank(current)) return false;
    const remDays = this.activeRemainingDays();
    return current !== 'FREE' && (remDays === null || remDays > 0);
  }

  effectiveSubRedeemPoints(plan: 'FREE' | 'SILVER' | 'GOLD'): number {
    if (!this.useSubPoints || plan === 'FREE') return 0;
    const fee = this.planMonthlyFee(plan);
    const maxForFee = Math.ceil(fee / 0.05);
    return Math.min(Math.max(0, Math.floor(Number(this.subRedeemPoints || 0))), this.activeAvailablePoints(), maxForFee);
  }

  subPointsDiscount(plan: 'FREE' | 'SILVER' | 'GOLD'): number {
    const fee = this.planMonthlyFee(plan);
    const disc = Math.round(this.effectiveSubRedeemPoints(plan) * 0.05 * 100) / 100;
    return Math.min(fee, disc);
  }

  subFinalAmount(plan: 'FREE' | 'SILVER' | 'GOLD'): number {
    if (this.adminOverride) return 0;
    return Math.max(0, Math.round((this.planMonthlyFee(plan) - this.subPointsDiscount(plan)) * 100) / 100);
  }

  subRemainingPointsAfter(plan: 'FREE' | 'SILVER' | 'GOLD'): number {
    return Math.max(0, this.activeLoyaltyPoints() - this.effectiveSubRedeemPoints(plan));
  }

  formatCardNumberInput(val: string): void {
    const digits = (val || '').replace(/\D/g, '').slice(0, 16);
    this.cardNumber = digits.replace(/(.{4})/g, '$1 ').trim();
  }

  formatExpiryInput(val: string): void {
    const digits = (val || '').replace(/\D/g, '').slice(0, 4);
    this.cardExpiry = digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
  }

  fillTestCard(): void {
    this.cardHolder = this.userMap().get(this.selectedDriverId) || 'Driver Mecanico';
    this.cardNumber = '4532 1234 5678 4242';
    this.cardExpiry = '12/28';
    this.cardCvv = '123';
  }

  requestPlanChange(plan: 'FREE' | 'SILVER' | 'GOLD'): void {
    if (!this.selectedDriverId) {
      this.toast.error('Select a driver first.');
      return;
    }
    if (this.activePlan() === plan) {
      this.toast.info(`Already subscribed to ${plan} plan.`);
      return;
    }
    if (this.isPlanDowngradeLocked(plan)) {
      this.toast.error(`Cannot downgrade from ${this.activePlan()} until ${this.activeEndDate() || 'end of cycle'}.`);
      return;
    }
    if (plan === 'FREE') {
      this.activatePlan('FREE');
      return;
    }
    // Reset checkout form cleanly for every paid plan upgrade
    this.useSubPoints = false;
    this.subRedeemPoints = 0;
    this.adminOverride = false;
    this.paymentMethod = 'EDINAR';
    this.cardHolder = '';
    this.cardNumber = '';
    this.cardExpiry = '';
    this.cardCvv = '';
    this.pendingPlan.set(plan);
  }

  cancelPlanChange(): void {
    this.pendingPlan.set(null);
  }

  confirmPlanChange(): void {
    const plan = this.pendingPlan();
    if (!plan) return;
    const finalAmt = this.subFinalAmount(plan);
    const digits = this.cardNumber.replace(/\D/g, '');
    if (finalAmt > 0 && !this.adminOverride) {
      if (digits.length < 4) {
        this.toast.error('Please enter card details (or click Fill Test Card).');
        return;
      }
      if (!/^\d{2}\/\d{2}$/.test(this.cardExpiry.trim())) {
        this.toast.error('Please enter a valid expiry date (MM/YY).');
        return;
      }
      if (!/^\d{3}$/.test(this.cardCvv.trim())) {
        this.toast.error('Please enter a valid 3-digit CVV.');
        return;
      }
    }
    const cardLast4 = !this.adminOverride && finalAmt > 0 && digits.length >= 4 ? digits.slice(-4) : undefined;
    const method = this.adminOverride ? 'ADMIN_OVERRIDE' : finalAmt === 0 ? 'POINTS' : this.paymentMethod;
    const redeemPts = this.effectiveSubRedeemPoints(plan);
    this.pendingPlan.set(null);
    this.activatePlan(plan, redeemPts, method, cardLast4);
  }

  activatePlan(
    plan: 'FREE' | 'SILVER' | 'GOLD',
    redeemPoints = 0,
    paymentMethod?: string,
    cardLast4?: string,
  ): void {
    if (!this.selectedDriverId) {
      this.toast.error('Select a driver first.');
      return;
    }
    if (this.activePlan() === plan) {
      return;
    }
    this.subSaving.set(true);
    this.api
      .createSubscription({
        userId: Number(this.selectedDriverId),
        userType: 'CLIENT',
        plan,
        monthlyFee: this.planMonthlyFee(plan),
        autoRenew: plan !== 'FREE',
        redeemPoints: redeemPoints > 0 ? redeemPoints : undefined,
        paymentMethod,
        cardLast4,
      })
      .subscribe({
        next: (sub) => {
          this.subSaving.set(false);
          const redeemed = sub.pointsRedeemed ?? redeemPoints;
          const remaining = sub.remainingPoints ?? sub.loyaltyPoints ?? this.activeLoyaltyPoints();
          const cost = sub.plan === 'GOLD' ? 1180 : sub.plan === 'SILVER' ? 580 : 0;
          const reserved = sub.reservedPoints ?? Math.min(remaining, cost);
          const available = sub.availablePoints ?? Math.max(0, remaining - reserved);
          this.activePlan.set(sub.plan);
          this.activeDiscount.set(sub.discountPercent ?? 0);
          this.activeLoyaltyPoints.set(remaining);
          this.activeReservedPoints.set(reserved);
          this.activeAvailablePoints.set(available);
          this.activeEndDate.set(sub.endDate ?? null);
          this.activeRemainingDays.set(sub.remainingDays ?? null);
          this.activeSubscriptionId.set(sub.id ?? null);
          this.subState.syncIfCurrentUser(this.selectedDriverId, sub);
          if (this.isPlanDowngradeLocked(plan)) {
      this.toast.error(`Cannot downgrade from ${this.activePlan()} until ${this.activeEndDate() || 'end of cycle'}.`);
      return;
    }
    if (plan === 'FREE') {
            this.toast.success(`Switched to FREE plan (${remaining} pts saved).`);
          } else {
            this.toast.success(
              `Pass ${sub.plan} activated until ${sub.endDate} (${redeemed} pts redeemed, ${remaining} pts saved).`,
            );
          }
          // Refresh driver subscription state cleanly
          this.onDriverSelect(this.selectedDriverId);
        },
        error: (err) => {
          this.subSaving.set(false);
          const msg = err?.error?.message || 'Failed to update subscription plan.';
          this.toast.error(msg);
        },
      });
  }

  downloadSubReceipt(): void {
    const subId = this.activeSubscriptionId();
    if (!subId) return;
    this.api.downloadSubscriptionReceiptPdf(subId).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Recu_Abonnement_SUB-2026-${String(subId).padStart(3, '0')}.pdf`;
        a.click();
        window.URL.revokeObjectURL(url);
      },
      error: () => this.toast.error('Subscription receipt PDF unavailable.'),
    });
  }

  onFilterProviderChange(providerId: number | string): void {
    const id = Number(providerId || 0);
    this.exportProviderId = id;
    this.filterProviderId.set(id);
  }

  onKeywordChange(val: string): void {
    this.keyword = val;
    this.keywordSignal.set(val);
  }

  onStatusChange(val: string): void {
    this.status = val;
    this.statusSignal.set(val);
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.keywordSignal.set(this.keyword);
    this.statusSignal.set(this.status);
    this.filterProviderId.set(Number(this.exportProviderId || 0));
    this.api.getBillingStats().subscribe({
      next: (s) => this.stats.set(s),
      error: () => undefined,
    });
    // Load full list so client-side filtering matches real provider & driver names immediately
    this.api.searchInvoices('', 'ALL').subscribe({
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
        this.toast.success('Invoice marked PAID');
        if (this.selectedDriverId === inv.driverId) {
          this.onDriverSelect(this.selectedDriverId);
        }
        this.subState.syncIfCurrentUser(inv.driverId);
        this.load();
      },
      error: () => this.toast.error('Cannot pay this invoice'),
    });
  }

  refund(inv: AdminInvoice): void {
    this.api.refundInvoice(inv.id).subscribe({
      next: () => {
        this.toast.success('Invoice refunded — credit note generated');
        this.load();
      },
      error: () => this.toast.error('Cannot refund this invoice'),
    });
  }

  cancel(inv: AdminInvoice): void {
    this.api.cancelInvoice(inv.id).subscribe({
      next: () => {
        this.toast.success('Invoice cancelled');
        this.load();
      },
      error: () => this.toast.error('Cannot cancel this invoice'),
    });
  }

  exportCsv(providerId?: number): void {
    const targetId = providerId !== undefined ? Number(providerId) : Number(this.exportProviderId || 0);
    if (targetId <= 0) {
      // Export all providers (PAID & REFUNDED) with UTF-8 BOM + semicolon delimiter for Excel
      const rows = this.filteredInvoices().filter((i) => i.status === 'PAID' || i.status === 'REFUNDED');
      if (rows.length === 0) {
        this.toast.error('No paid or refunded invoices to export.');
        return;
      }
      const pMap = this.providerMap();
      const header = 'Reference;Date;Provider;Service;Subtotal_TND;Discount_TND;Total_TND;Commission_10pct_TND;Provider_Payout_TND;Status';
      const lines = rows.map((inv) => {
        const prefix = inv.status === 'REFUNDED' ? 'AV' : 'FAC';
        const ref = `${prefix}-2026-${String(inv.id).padStart(3, '0')}`;
        const date = inv.createdAt ? inv.createdAt.replace('T', ' ').slice(0, 16) : '';
        const provider = (pMap.get(inv.providerId) || 'Garage Partenaire Mecanico').replace(/;/g, ' ');
        const service = inv.status === 'REFUNDED' ? 'CREDIT_NOTE' : 'ASSISTANCE';
        return [
          ref,
          date,
          provider,
          service,
          Number(inv.subtotal ?? 0).toFixed(2),
          Number(inv.discountAmount ?? 0).toFixed(2),
          Number(inv.total ?? 0).toFixed(2),
          Number(inv.commissionAmount ?? 0).toFixed(2),
          Number(inv.providerPayout ?? 0).toFixed(2),
          inv.status,
        ].join(';');
      });
      const csv = '\uFEFF' + [header, ...lines].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'rapport_revenus_all_providers.csv';
      a.click();
      window.URL.revokeObjectURL(url);
      this.toast.success('Revenue CSV exported for all providers');
      return;
    }

    this.api.exportProviderRevenueCsv(targetId).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `rapport_revenus_${targetId}.csv`;
        a.click();
        window.URL.revokeObjectURL(url);
        this.toast.success('Revenue CSV exported successfully');
      },
      error: () => this.toast.error('CSV export failed'),
    });
  }

  pdf(inv: AdminInvoice): void {
    this.api.downloadInvoicePdf(inv.id).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const prefix = inv.status === 'REFUNDED' ? 'AV' : 'FAC';
        a.download = `${prefix}-2026-${String(inv.id).padStart(3, '0')}.pdf`;
        a.click();
        window.URL.revokeObjectURL(url);
      },
      error: () => this.toast.error('PDF generation failed'),
    });
  }
}
