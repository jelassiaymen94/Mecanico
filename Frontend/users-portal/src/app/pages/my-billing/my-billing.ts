import { DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminInvoice, AdminPlatformApi, AdminProvider } from '../../core/admin-platform-api.service';
import { AuthService } from '../../core/auth.service';
import { ToastService } from '../../core/toast.service';
import { UserSubscriptionStateService } from '../../core/user-subscription-state.service';

@Component({
  selector: 'app-my-billing',
  imports: [FormsModule, DecimalPipe],
  templateUrl: './my-billing.html',
  styleUrl: './my-billing.scss',
})
export class MyBillingComponent implements OnInit {
  private readonly api = inject(AdminPlatformApi);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly subState = inject(UserSubscriptionStateService);

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly invoices = signal<AdminInvoice[]>([]);
  readonly providers = signal<AdminProvider[]>([]);

  readonly plan = signal<'FREE' | 'SILVER' | 'GOLD'>('FREE');
  readonly discountPercent = signal(0);
  readonly loyaltyPoints = signal(0);
  readonly reservedPoints = signal(0);
  readonly availablePoints = signal(0);
  readonly endDate = signal<string | null>(null);
  readonly remainingDays = signal<number | null>(null);
  readonly subscriptionId = signal<number | null>(null);

  // Pay Invoice Modal state
  readonly payTarget = signal<AdminInvoice | null>(null);
  useInvoicePoints = false;
  invoiceRedeemPoints = 0;

  // Upgrade Subscription Modal state
  readonly upgradeTarget = signal<'SILVER' | 'GOLD' | null>(null);
  useSubPoints = false;
  subRedeemPoints = 0;

  // Shared simulated Tunisian card state (only cardLast4 is ever sent; never full number or CVV)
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

  readonly providerMap = computed(() => {
    const map = new Map<number, string>([
      [101, 'Garage Express Tunis — Charguia 2'],
      [102, 'SOS Remorquage Ariana'],
    ]);
    for (const p of this.providers()) map.set(p.id, this.fixMojibake(p.name));
    return map;
  });

  ngOnInit(): void {
    this.loadAll();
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

  loadAll(): void {
    const userId = this.auth.user()?.id;
    if (!userId) return;
    this.loading.set(true);

    this.api.getActiveSubscription(userId).subscribe({
      next: (sub) => {
        const total = sub.loyaltyPoints ?? 0;
        const cost = this.renewalCostForPlan(sub.plan);
        const reserved = sub.reservedPoints ?? (cost > 0 && total >= cost ? cost : 0);
        const available = sub.availablePoints ?? Math.max(0, total - reserved);
        this.plan.set(sub.plan);
        this.discountPercent.set(sub.discountPercent ?? 0);
        this.loyaltyPoints.set(total);
        this.reservedPoints.set(reserved);
        this.availablePoints.set(available);
        this.endDate.set(sub.endDate ?? null);
        this.remainingDays.set(sub.remainingDays ?? null);
        this.subscriptionId.set(sub.id ?? null);
        this.subState.syncIfCurrentUser(userId, sub);
      },
      error: () => {
        this.plan.set('FREE');
        this.discountPercent.set(0);
        this.loyaltyPoints.set(0);
        this.reservedPoints.set(0);
        this.availablePoints.set(0);
      },
    });

    this.api.getClientInvoices(userId).subscribe({
      next: (list) => {
        this.invoices.set(list ?? []);
        this.loading.set(false);
      },
      error: () => {
        this.invoices.set([]);
        this.loading.set(false);
      },
    });

    this.api.listProviders().subscribe({
      next: (list) => this.providers.set(list ?? []),
      error: () => undefined,
    });
  }

  renewalCostForPlan(plan: 'FREE' | 'SILVER' | 'GOLD'): number {
    return plan === 'GOLD' ? 1180 : plan === 'SILVER' ? 580 : 0;
  }

  planMonthlyFee(plan: 'FREE' | 'SILVER' | 'GOLD'): number {
    return plan === 'GOLD' ? 59 : plan === 'SILVER' ? 29 : 0;
  }

  planRank(plan: 'FREE' | 'SILVER' | 'GOLD'): number {
    return plan === 'GOLD' ? 2 : plan === 'SILVER' ? 1 : 0;
  }

  isDowngradeLocked(target: 'FREE' | 'SILVER' | 'GOLD'): boolean {
    const cur = this.plan();
    if (this.planRank(target) >= this.planRank(cur)) return false;
    const rem = this.remainingDays();
    return cur !== 'FREE' && (rem === null || rem > 0);
  }

  reservedProgressPercent(): number {
    return Math.min(100, (Math.min(2500, Math.max(0, this.reservedPoints())) / 2500) * 100);
  }

  availableProgressPercent(): number {
    const avail = Math.min(Math.max(0, this.availablePoints()), Math.max(0, 2500 - this.reservedPoints()));
    return Math.min(100, (avail / 2500) * 100);
  }

  newCycleEndDate(): string {
    const d = new Date();
    d.setMonth(d.getMonth() + 1);
    return d.toISOString().slice(0, 10);
  }

  // ---- Card helpers ----
  resetCardForm(): void {
    this.paymentMethod = 'EDINAR';
    this.cardHolder = '';
    this.cardNumber = '';
    this.cardExpiry = '';
    this.cardCvv = '';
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
    this.cardHolder = this.auth.user()?.fullName || 'Client Mecanico';
    this.cardNumber = '4532 1234 5678 4242';
    this.cardExpiry = '12/28';
    this.cardCvv = '123';
  }

  private validateCardIfNeeded(finalAmount: number): string | null | undefined {
    if (finalAmount <= 0) return undefined;
    const digits = this.cardNumber.replace(/\D/g, '');
    if (digits.length < 4) {
      this.toast.error('Please enter card details (or click Fill Test Card).');
      return null;
    }
    if (!/^\d{2}\/\d{2}$/.test(this.cardExpiry.trim())) {
      this.toast.error('Please enter a valid expiry date (MM/YY).');
      return null;
    }
    if (!/^\d{3}$/.test(this.cardCvv.trim())) {
      this.toast.error('Please enter a valid 3-digit CVV.');
      return null;
    }
    return digits.slice(-4);
  }

  // ---- Pay Now Modal (Invoice) ----
  openPayModal(inv: AdminInvoice): void {
    this.useInvoicePoints = false;
    this.invoiceRedeemPoints = 0;
    this.resetCardForm();
    this.payTarget.set(inv);
  }

  closePayModal(): void {
    this.payTarget.set(null);
  }

  effectiveInvoicePoints(): number {
    const inv = this.payTarget();
    if (!inv || !this.useInvoicePoints) return 0;
    const maxForTotal = Math.floor(Number(inv.total || 0) / 0.05);
    return Math.min(Math.max(0, Math.floor(Number(this.invoiceRedeemPoints || 0))), this.availablePoints(), maxForTotal);
  }

  invoicePointsDiscount(): number {
    const inv = this.payTarget();
    if (!inv) return 0;
    return Math.min(Number(inv.total || 0), Math.round(this.effectiveInvoicePoints() * 0.05 * 100) / 100);
  }

  invoiceFinalDue(): number {
    const inv = this.payTarget();
    if (!inv) return 0;
    return Math.max(0, Math.round((Number(inv.total || 0) - this.invoicePointsDiscount()) * 100) / 100);
  }

  confirmPayInvoice(): void {
    const inv = this.payTarget();
    if (!inv) return;
    const finalDue = this.invoiceFinalDue();
    const last4 = this.validateCardIfNeeded(finalDue);
    if (last4 === null) return;

    const pts = this.effectiveInvoicePoints();
    this.saving.set(true);
    this.api.payInvoice(inv.id, pts > 0 ? pts : undefined).subscribe({
      next: () => {
        this.saving.set(false);
        this.payTarget.set(null);
        const earned = finalDue > 0 ? 10 + Math.floor(finalDue * 0.1) : 0;
        this.toast.success(
          pts > 0
            ? `Payment confirmed (-${pts} pts used, +${earned} pts earned)!`
            : `Payment confirmed (+${earned} pts earned)!`,
        );
        this.loadAll();
      },
      error: (err) => {
        this.saving.set(false);
        this.toast.error(err?.error?.message || 'Payment failed.');
      },
    });
  }

  // ---- Self-Service Upgrade Modal (Subscription) ----
  openUpgradeModal(plan: 'SILVER' | 'GOLD'): void {
    if (this.plan() === plan || this.isDowngradeLocked(plan)) return;
    this.useSubPoints = false;
    this.subRedeemPoints = 0;
    this.resetCardForm();
    this.upgradeTarget.set(plan);
  }

  closeUpgradeModal(): void {
    this.upgradeTarget.set(null);
  }

  silverUpgradeDiscount(plan: 'SILVER' | 'GOLD'): number {
    if (plan === 'GOLD' && this.plan() === 'SILVER' && (this.remainingDays() === null || this.remainingDays()! > 0)) {
      return 14.5;
    }
    return 0;
  }

  effectiveSubPoints(plan: 'SILVER' | 'GOLD'): number {
    if (!this.useSubPoints) return 0;
    const feeAfterSilver = Math.max(0, this.planMonthlyFee(plan) - this.silverUpgradeDiscount(plan));
    const maxForFee = Math.ceil(feeAfterSilver / 0.05);
    return Math.min(Math.max(0, Math.floor(Number(this.subRedeemPoints || 0))), this.availablePoints(), maxForFee);
  }

  subPointsDiscount(plan: 'SILVER' | 'GOLD'): number {
    const feeAfterSilver = Math.max(0, this.planMonthlyFee(plan) - this.silverUpgradeDiscount(plan));
    return Math.min(feeAfterSilver, Math.round(this.effectiveSubPoints(plan) * 0.05 * 100) / 100);
  }

  subFinalDue(plan: 'SILVER' | 'GOLD'): number {
    return Math.max(0, Math.round((this.planMonthlyFee(plan) - this.silverUpgradeDiscount(plan) - this.subPointsDiscount(plan)) * 100) / 100);
  }

  confirmUpgrade(): void {
    const plan = this.upgradeTarget();
    const userId = this.auth.user()?.id;
    if (!plan || !userId) return;
    const finalDue = this.subFinalDue(plan);
    const last4 = this.validateCardIfNeeded(finalDue);
    if (last4 === null) return;

    const redeemPts = this.effectiveSubPoints(plan);
    this.saving.set(true);
    this.api
      .createSubscription({
        userId,
        userType: 'CLIENT',
        plan,
        monthlyFee: this.planMonthlyFee(plan),
        autoRenew: true,
        redeemPoints: redeemPts > 0 ? redeemPts : undefined,
        paymentMethod: finalDue === 0 ? 'POINTS' : this.paymentMethod,
        cardLast4: last4,
      })
      .subscribe({
        next: (sub) => {
          this.saving.set(false);
          this.upgradeTarget.set(null);
          this.toast.success(
            `Pass ${sub.plan} activated until ${sub.endDate} (${sub.pointsRedeemed ?? redeemPts} pts redeemed, ${sub.remainingPoints ?? sub.loyaltyPoints ?? 0} pts saved).`,
          );
          this.loadAll();
        },
        error: (err) => {
          this.saving.set(false);
          this.toast.error(err?.error?.message || 'Subscription upgrade failed.');
        },
      });
  }

  downloadPdf(inv: AdminInvoice): void {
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
      error: () => this.toast.error('PDF download failed.'),
    });
  }

  downloadSubReceipt(): void {
    const id = this.subscriptionId();
    if (!id) return;
    this.api.downloadSubscriptionReceiptPdf(id).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Recu_Abonnement_SUB-2026-${String(id).padStart(3, '0')}.pdf`;
        a.click();
        window.URL.revokeObjectURL(url);
      },
      error: () => this.toast.error('Subscription receipt unavailable.'),
    });
  }
}
