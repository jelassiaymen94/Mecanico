import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BillingApiService } from '../../../../core/services/billing.service';
import { AppStateService } from '../../../../core/services/state.service';
import { UserContextService } from '../../../../core/services/user-context.service';
import { QuoteResponse } from '../../../../core/models/billing.models';
import { RefCodePipe } from '../../../../shared/pipes/ref-code.pipe';

@Component({
  selector: 'app-admin-quotes',
  standalone: true,
  imports: [CommonModule, RefCodePipe],
  template: `
    <div class="admin-quotes-page">
      
      <div class="page-top">
        <div>
          <div class="tag">ESTIMATIONS D'ASSISTANCE</div>
          <h1 class="title">Devis Atelier Émis par la Plateforme</h1>
        </div>
        <button class="btn btn-outline" (click)="loadQuotes()">
          🔄 Actualiser
        </button>
      </div>

      <div class="card table-card">
        <table class="admin-table">
          <thead>
            <tr>
              <th>Réf. Devis</th>
              <th>Garage Partenaire</th>
              <th>Prestation</th>
              <th>Distance (km)</th>
              <th>Urgence</th>
              <th class="text-right">Base</th>
              <th class="text-right">Distance (2.50)</th>
              <th class="text-right">Surcharge</th>
              <th class="text-right">Total Estimé</th>
              <th>Validité</th>
              <th class="text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let q of quotes()">
              <td>
                <span class="mono-nums font-bold">{{ q.id | refCode:'DEV' }}</span>
              </td>
              <td>
                <span>{{ userContext.getGarageName(q.providerId) }}</span>
              </td>
              <td>
                <span class="service-pill">{{ q.serviceType }}</span>
              </td>
              <td class="mono-nums">
                {{ q.distanceKm }} km
              </td>
              <td>
                <span class="urgency-pill" [class.high]="q.urgency === 'HIGH'">{{ q.urgency }}</span>
              </td>
              <td class="text-right mono-nums">
                {{ q.basePrice | number:'1.2-2' }} TND
              </td>
              <td class="text-right mono-nums">
                {{ q.distancePrice | number:'1.2-2' }} TND
              </td>
              <td class="text-right mono-nums">
                +{{ q.urgencySurcharge | number:'1.2-2' }} TND
              </td>
              <td class="text-right mono-nums font-bold text-crimson">
                {{ q.estimatedTotal | number:'1.2-2' }} TND
              </td>
              <td class="mono-nums text-xs">
                {{ q.validUntil | date:'dd/MM HH:mm' }}
              </td>
              <td class="text-right">
                <button class="btn btn-sm btn-outline" (click)="convertToInvoice(q)">
                  + Facturer
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

    </div>
  `,
  styles: [`
    .admin-quotes-page {
      display: flex;
      flex-direction: column;
      gap: 20px;
    }
    .page-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
    }
    .tag {
      font-size: 11px;
      font-weight: 700;
      color: var(--crimson-red);
      font-family: var(--font-mono);
      margin-bottom: 4px;
    }
    .title {
      font-size: 24px;
      font-weight: 800;
    }
    .table-card {
      overflow: hidden;
    }
    .admin-table {
      width: 100%;
      border-collapse: collapse;
      text-align: left;
    }
    .admin-table th {
      background: #FAFAF9;
      padding: 12px 16px;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--text-muted);
      border-bottom: 1px solid var(--border-hairline);
    }
    .admin-table td {
      padding: 14px 16px;
      border-bottom: 1px solid var(--border-hairline);
      font-size: 13px;
    }
    .service-pill {
      font-size: 11px;
      font-weight: 700;
      background: var(--bg-subtle);
      padding: 3px 8px;
      border-radius: 4px;
      font-family: var(--font-mono);
    }
    .urgency-pill {
      font-size: 11px;
      font-weight: 600;
      padding: 2px 6px;
      border-radius: 4px;
      background: #F4F4F5;
      color: #71717A;
    }
    .urgency-pill.high {
      background: #FEF2F2;
      color: #DC2626;
      font-weight: 700;
    }
    .text-crimson { color: var(--crimson-red); }
    .btn-sm { padding: 4px 8px; font-size: 11px; }
  `]
})
export class AdminQuotesComponent implements OnInit {
  private readonly billingApi = inject(BillingApiService);
  readonly userContext = inject(UserContextService);
  readonly state = inject(AppStateService);

  quotes = signal<QuoteResponse[]>([]);

  ngOnInit(): void {
    this.loadQuotes();
  }

  loadQuotes(): void {
    this.billingApi.getAllQuotes().subscribe({
      next: (data) => this.quotes.set(data),
      error: (e) => console.error(e)
    });
  }

  convertToInvoice(quote: QuoteResponse): void {
    this.billingApi.generateInvoice({
      requestId: quote.requestId,
      providerId: quote.providerId,
      driverId: this.userContext.selectedClientId,
      quoteId: quote.id,
      subtotal: quote.estimatedTotal
    }).subscribe({
      next: (inv) => {
        const ref = `FAC-2026-${String(inv.id).padStart(3, '0')}`;
        this.state.showSuccess(
          'Facture générée',
          `Facture ${ref} émise au statut PENDING pour un montant de ${inv.total.toFixed(2)} TND.`
        );
      },
      error: (err) => {
        this.state.showError('Erreur facturation', err.error?.message || 'Impossible d\'émettre la facture.');
      }
    });
  }
}
