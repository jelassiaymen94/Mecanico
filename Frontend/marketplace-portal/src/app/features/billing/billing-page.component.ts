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
import { HubAuthService } from '../../core/hub-auth.service';
import {
  BillingStatsResponse,
  InvoiceResponse,
  PlanType,
  ProviderRevenueResponse,
  QuoteResponse,
  ServiceType,
  SubscriptionResponse,
  Urgency,
} from '../../core/models/billing.model';
import { BillingService } from '../../core/services/billing.service';

type BillingTab = 'invoices' | 'quote' | 'subscriptions' | 'revenue';

@Component({
  selector: 'app-billing-page',
  standalone: true,
  imports: [CommonModule, FormsModule, DecimalPipe],
  templateUrl: './billing-page.component.html',
  styleUrl: './billing-page.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BillingPageComponent implements OnInit {
  readonly auth = inject(HubAuthService);
  private readonly billingService = inject(BillingService);

  readonly activeTab = signal<BillingTab>('invoices');
  readonly loading = signal(false);
  readonly working = signal(false);
  readonly statusMessage = signal('');
  readonly errorMessage = signal('');

  readonly invoices = signal<InvoiceResponse[]>([]);
  readonly selectedInvoice = signal<InvoiceResponse | null>(null);
  readonly activeSubscription = signal<SubscriptionResponse | null>(null);
  readonly stats = signal<BillingStatsResponse | null>(null);
  readonly providerRevenue = signal<ProviderRevenueResponse | null>(null);
  readonly latestQuote = signal<QuoteResponse | null>(null);

  // Filters
  searchKeyword = '';
  statusFilter = 'ALL';

  // Quote Estimator form
  quoteServiceType: ServiceType = 'TOW';
  quoteDistanceKm = 18;
  quoteUrgency: Urgency = 'MEDIUM';
  quoteBasePrice = 45;
  quotePromoCode = '';
  quoteProviderId = 1;

  // Provider revenue lookup
  revenueProviderId = 1;

  readonly paidTotal = computed(() =>
    this.invoices()
      .filter((i) => i.status === 'PAID')
      .reduce((sum, i) => sum + (i.total ?? 0), 0),
  );

  readonly pendingCount = computed(
    () => this.invoices().filter((i) => i.status === 'PENDING' || i.status === 'ISSUED').length,
  );

  ngOnInit(): void {
    this.loadAll();
  }

  loadAll(): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.billingService
      .searchInvoices({
        keyword: this.searchKeyword || undefined,
        status: this.statusFilter,
        page: 0,
        size: 30,
      })
      .subscribe({
        next: (res) => {
          this.invoices.set(res.content ?? []);
          this.loading.set(false);
        },
        error: () => {
          this.loading.set(false);
          this.errorMessage.set(
            'Le service Facturation & Paiements est momentanément indisponible.',
          );
        },
      });

    const userId = this.auth.user()?.id ?? 1;
    this.billingService.getActiveSubscription(userId).subscribe({
      next: (sub) => this.activeSubscription.set(sub),
      error: () => this.activeSubscription.set(null),
    });

    this.billingService.getBillingStats().subscribe({
      next: (s) => this.stats.set(s),
      error: () => undefined,
    });

    this.loadProviderRevenue();
  }

  loadProviderRevenue(): void {
    this.billingService.getProviderRevenue(Number(this.revenueProviderId || 1)).subscribe({
      next: (rev) => this.providerRevenue.set(rev),
      error: () => this.providerRevenue.set(null),
    });
  }

  applyInvoiceFilters(): void {
    this.loadAll();
  }

  payInvoice(inv: InvoiceResponse): void {
    this.working.set(true);
    this.errorMessage.set('');
    this.billingService.payInvoice(inv.id).subscribe({
      next: (updated) => {
        this.working.set(false);
        this.statusMessage.set(`Facture #${updated.id} réglée avec succès.`);
        this.selectedInvoice.set(updated);
        this.loadAll();
      },
      error: () => {
        this.working.set(false);
        this.errorMessage.set('Impossible de régler cette facture.');
      },
    });
  }

  refundInvoice(inv: InvoiceResponse): void {
    this.working.set(true);
    this.billingService.refundInvoice(inv.id).subscribe({
      next: (updated) => {
        this.working.set(false);
        this.statusMessage.set(`Facture #${updated.id} remboursée.`);
        this.selectedInvoice.set(updated);
        this.loadAll();
      },
      error: () => {
        this.working.set(false);
        this.errorMessage.set('Remboursement refusé pour ce statut.');
      },
    });
  }

  cancelInvoice(inv: InvoiceResponse): void {
    this.working.set(true);
    this.billingService.cancelInvoice(inv.id).subscribe({
      next: (updated) => {
        this.working.set(false);
        this.statusMessage.set(`Facture #${updated.id} annulée.`);
        this.selectedInvoice.set(updated);
        this.loadAll();
      },
      error: () => {
        this.working.set(false);
        this.errorMessage.set('Annulation impossible pour ce statut.');
      },
    });
  }

  downloadPdf(id: number): void {
    this.billingService.downloadInvoicePdf(id).subscribe({
      next: (blob) => {
        const ref = `FAC-2026-${String(id).padStart(3, '0')}`;
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${ref}.pdf`;
        a.click();
        window.URL.revokeObjectURL(url);
        this.statusMessage.set(`Reçu PDF ${ref}.pdf téléchargé.`);
      },
      error: () => this.errorMessage.set('Impossible de générer le PDF.'),
    });
  }

  calculateQuote(): void {
    this.working.set(true);
    this.errorMessage.set('');
    this.billingService
      .calculateQuote({
        requestId: Math.floor(1000 + Math.random() * 9000),
        providerId: Number(this.quoteProviderId || 1),
        serviceType: this.quoteServiceType,
        distanceKm: Number(this.quoteDistanceKm),
        urgency: this.quoteUrgency,
        basePrice: Number(this.quoteBasePrice),
        promoCode: this.quotePromoCode.trim() || undefined,
      })
      .subscribe({
        next: (quote) => {
          this.working.set(false);
          this.latestQuote.set(quote);
          this.statusMessage.set(`Devis #${quote.id} calculé.`);
        },
        error: () => {
          this.working.set(false);
          this.errorMessage.set('Erreur lors du calcul du devis.');
        },
      });
  }

  convertQuoteToInvoice(quote: QuoteResponse): void {
    this.working.set(true);
    this.billingService
      .generateInvoice({
        requestId: quote.requestId,
        providerId: quote.providerId,
        driverId: this.auth.user()?.id ?? 1,
        quoteId: quote.id,
        subtotal: quote.estimatedTotal,
      })
      .subscribe({
        next: (inv) => {
          this.working.set(false);
          this.statusMessage.set(`Facture #${inv.id} générée depuis le devis #${quote.id}.`);
          this.activeTab.set('invoices');
          this.loadAll();
        },
        error: () => {
          this.working.set(false);
          this.errorMessage.set('Une facture existe déjà pour cette intervention.');
        },
      });
  }

  activatePlan(plan: PlanType): void {
    const userId = this.auth.user()?.id ?? 1;
    const fees: Record<PlanType, number> = { FREE: 0, SILVER: 29, GOLD: 59 };
    this.working.set(true);
    this.billingService
      .createSubscription({
        userId,
        userType: 'CLIENT',
        plan,
        monthlyFee: fees[plan],
        autoRenew: true,
      })
      .subscribe({
        next: (sub) => {
          this.working.set(false);
          this.activeSubscription.set(sub);
          this.statusMessage.set(`Abonnement ${sub.plan} activé (${sub.discountPercent}% remise).`);
        },
        error: () => {
          this.working.set(false);
          this.errorMessage.set('Impossible de modifier l’abonnement.');
        },
      });
  }

  statusLabel(status: string): string {
    const map: Record<string, string> = {
      DRAFT: 'Brouillon',
      PENDING: 'En attente',
      ISSUED: 'Émise',
      PAID: 'Payée',
      CANCELLED: 'Annulée',
      REFUNDED: 'Remboursée',
    };
    return map[status] ?? status;
  }
}
