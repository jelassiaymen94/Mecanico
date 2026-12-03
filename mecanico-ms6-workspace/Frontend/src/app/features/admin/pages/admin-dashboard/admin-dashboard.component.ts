import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { BillingApiService } from '../../../../core/services/billing.service';
import { AppStateService } from '../../../../core/services/state.service';
import { UserContextService } from '../../../../core/services/user-context.service';
import { BillingStatsResponse, InvoiceResponse, QuoteResponse } from '../../../../core/models/billing.models';
import { RefCodePipe } from '../../../../shared/pipes/ref-code.pipe';
import { ReceiptDrawerComponent } from '../../../billing/components/receipt-drawer/receipt-drawer.component';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, RefCodePipe, ReceiptDrawerComponent],
  template: `
    <div class="admin-dashboard-page">
      
      <!-- Dashboard Top Header -->
      <div class="dash-header">
        <div>
          <div class="dash-pretitle">VUE D'ENSEMBLE FINANCIÈRE &amp; OPÉRATIONNELLE</div>
          <h1 class="dash-title">Tableau de Bord Atelier</h1>
        </div>
        <div class="dash-actions">
          <button class="btn btn-outline" [disabled]="syncing()" (click)="syncAllData()">
            {{ syncing() ? '⏳ Synchronisation...' : '🔄 Synchroniser Données' }}
          </button>
          <a routerLink="/client/quotes" class="btn btn-primary">
            + Émettre un Devis Express
          </a>
        </div>
      </div>

      <!-- 4 Top KPI Cards Strip -->
      <div class="kpi-grid">
        <div class="card kpi-box">
          <div class="kpi-header">
            <span class="kpi-tag">VOLUME BRUT TOTAL</span>
            <span class="kpi-icon">💰</span>
          </div>
          <div class="kpi-value mono-nums">{{ totalGrossVolume() | number:'1.2-2' }} <span class="unit">TND</span></div>
          <div class="kpi-desc">Chiffre d'affaires total facturé conducteurs</div>
        </div>

        <div class="card kpi-box">
          <div class="kpi-header">
            <span class="kpi-tag">COMMISSIONS PLATEFORME (10%)</span>
            <span class="kpi-icon">🏦</span>
          </div>
          <div class="kpi-value mono-nums text-muted">{{ totalCommissions() | number:'1.2-2' }} <span class="unit">TND</span></div>
          <div class="kpi-desc">Marge brute plateforme MECANICO</div>
        </div>

        <div class="card kpi-box kpi-box-net">
          <div class="kpi-header">
            <span class="kpi-tag text-crimson">NET REVERSÉ GARAGES</span>
            <span class="kpi-icon">🔧</span>
          </div>
          <div class="kpi-value mono-nums text-crimson">{{ totalNetPayout() | number:'1.2-2' }} <span class="unit">TND</span></div>
          <div class="kpi-desc">Reversements directs aux prestataires</div>
        </div>

        <div class="card kpi-box">
          <div class="kpi-header">
            <span class="kpi-tag">INTERVENTIONS TRAITÉES</span>
            <span class="kpi-icon">📄</span>
          </div>
          <div class="kpi-value mono-nums">{{ allInvoices().length }}</div>
          <div class="kpi-desc">
            <span class="badge badge-paid">{{ paidCount() }} PAYÉES</span>
            <span class="badge badge-pending ml-1">{{ pendingCount() }} EN COURS</span>
          </div>
        </div>
      </div>

      <!-- Recent Platform Invoices Table with Actions -->
      <div class="card recent-table-card">
        <div class="table-card-top">
          <div>
            <h3 class="table-card-title">Dernières Factures d'Intervention Émises</h3>
            <p class="table-card-desc">Contrôle direct des règlements, annulations et remboursements.</p>
          </div>
          <a routerLink="/garage/invoices" class="btn btn-outline btn-sm">
            Voir Toutes les Factures ({{ allInvoices().length }}) →
          </a>
        </div>

        <table class="dash-table">
          <thead>
            <tr>
              <th>Réf. Facture</th>
              <th>Service</th>
              <th>Conducteur</th>
              <th>Garage</th>
              <th class="text-right">Total TTC</th>
              <th>Statut</th>
              <th class="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr
              *ngFor="let inv of recentInvoices()"
              class="clickable-row"
              (click)="selectedInvoice.set(inv)"
            >
              <td>
                <span class="mono-nums font-bold">{{ inv.id | refCode:'FAC' }}</span>
              </td>
              <td>
                <span>{{ inv.quote?.serviceType || 'ASSISTANCE' }}</span>
              </td>
              <td>
                <span>{{ userContext.getClientName(inv.driverId) }}</span>
              </td>
              <td>
                <span class="text-muted">{{ userContext.getGarageName(inv.providerId) }}</span>
              </td>
              <td class="text-right mono-nums font-bold">
                {{ inv.total | number:'1.2-2' }} TND
              </td>
              <td>
                <span class="badge" [ngClass]="'badge-' + inv.status.toLowerCase()">
                  {{ inv.status }}
                </span>
              </td>
              <td class="text-right" (click)="$event.stopPropagation()">
                <div class="table-btn-group">
                  <button
                    *ngIf="inv.status === 'PENDING' || inv.status === 'ISSUED'"
                    class="btn btn-sm btn-primary"
                    (click)="pay(inv.id)"
                  >
                    Valider Paiement
                  </button>
                  <button
                    *ngIf="inv.status === 'PENDING' || inv.status === 'DRAFT'"
                    class="btn btn-sm btn-outline text-crimson"
                    (click)="cancel(inv.id)"
                  >
                    Annuler
                  </button>
                  <button
                    *ngIf="inv.status === 'PAID'"
                    class="btn btn-sm btn-outline"
                    (click)="refund(inv.id)"
                  >
                    Rembourser
                  </button>
                  <button
                    class="btn btn-sm btn-ghost"
                    (click)="selectedInvoice.set(inv)"
                  >
                    Reçu ↗
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Receipt Modal -->
      <app-receipt-drawer
        [invoice]="selectedInvoice()"
        (close)="selectedInvoice.set(null)"
        (pay)="pay($event)"
        (cancel)="cancel($event)"
        (refund)="refund($event)"
      ></app-receipt-drawer>

    </div>
  `,
  styles: [`
    .admin-dashboard-page {
      display: flex;
      flex-direction: column;
      gap: 24px;
    }
    .dash-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
    }
    .dash-pretitle {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: var(--crimson-red);
      font-family: var(--font-mono);
      margin-bottom: 4px;
    }
    .dash-title {
      font-size: 26px;
      font-weight: 800;
      color: var(--text-main);
    }
    .dash-actions {
      display: flex;
      gap: 10px;
    }

    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
      gap: 16px;
    }
    .kpi-box {
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .kpi-box-net {
      border-color: var(--crimson-border);
      background: #FFFDFD;
    }
    .kpi-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .kpi-tag {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.06em;
      color: var(--text-muted);
      font-family: var(--font-mono);
    }
    .kpi-icon {
      font-size: 18px;
    }
    .kpi-value {
      font-size: 28px;
      font-weight: 800;
      color: var(--text-main);
    }
    .unit {
      font-size: 14px;
      color: var(--text-muted);
    }
    .kpi-desc {
      font-size: 11px;
      color: var(--text-muted);
    }
    .ml-1 { margin-left: 4px; }

    /* Topology Banner */
    .topo-banner {
      padding: 20px 24px;
      background: #FFFFFF;
    }
    .topo-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 16px;
      padding-bottom: 10px;
      border-bottom: 1px solid var(--border-hairline);
    }
    .topo-title {
      font-size: 13px;
      font-weight: 700;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .dot-online {
      width: 8px;
      height: 8px;
      background: #10B981;
      border-radius: 50%;
    }
    .nodes-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 16px;
    }
    .node-item {
      background: #FAFAF9;
      border: 1px solid var(--border-hairline);
      border-radius: 6px;
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    .node-badge {
      font-size: 9px;
      font-weight: 700;
      color: var(--crimson-red);
      font-family: var(--font-mono);
    }
    .node-name {
      font-size: 14px;
      font-weight: 700;
      color: var(--text-main);
    }
    .node-url {
      font-size: 11px;
      color: var(--text-muted);
    }
    .node-status {
      font-size: 10px;
      margin-top: 4px;
    }
    .text-emerald { color: #059669; }

    /* Recent Table */
    .recent-table-card {
      overflow: hidden;
      background: #FFFFFF;
    }
    .table-card-top {
      padding: 20px 24px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1px solid var(--border-hairline);
    }
    .table-card-title {
      font-size: 16px;
      font-weight: 700;
    }
    .table-card-desc {
      font-size: 12px;
      color: var(--text-muted);
      margin-top: 2px;
    }
    .dash-table {
      width: 100%;
      border-collapse: collapse;
      text-align: left;
    }
    .dash-table th {
      background: #FAFAF9;
      padding: 12px 20px;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--text-muted);
      border-bottom: 1px solid var(--border-hairline);
    }
    .dash-table td {
      padding: 14px 20px;
      border-bottom: 1px solid var(--border-hairline);
      font-size: 13px;
    }
    .clickable-row {
      cursor: pointer;
      transition: background 0.1s;
    }
    .clickable-row:hover {
      background: #FDFCFA;
    }
    .table-btn-group {
      display: flex;
      justify-content: flex-end;
      gap: 6px;
    }
    .btn-sm { padding: 4px 10px; font-size: 11px; }
    .text-crimson { color: var(--crimson-red); border-color: var(--crimson-border); }
  `]
})
export class AdminDashboardComponent implements OnInit {
  private readonly billingApi = inject(BillingApiService);
  readonly userContext = inject(UserContextService);
  readonly state = inject(AppStateService);

  allInvoices = signal<InvoiceResponse[]>([]);
  allQuotes = signal<QuoteResponse[]>([]);
  stats = signal<BillingStatsResponse | null>(null);
  selectedInvoice = signal<InvoiceResponse | null>(null);
  syncing = signal<boolean>(false);

  ngOnInit(): void {
    this.loadAllData();
  }

  loadAllData(showToast: boolean = false): void {
    this.syncing.set(true);
    forkJoin({
      invoices: this.billingApi.getAllInvoices(),
      quotes: this.billingApi.getAllQuotes(),
      stats: this.billingApi.getBillingStats()
    }).subscribe({
      next: ({ invoices, quotes, stats }) => {
        this.allInvoices.set(invoices);
        this.allQuotes.set(quotes);
        this.stats.set(stats);
        this.syncing.set(false);
        if (showToast) {
          this.state.showSuccess('Données actualisées', 'Les factures, devis et indicateurs financiers sont à jour.');
        }
      },
      error: (err) => {
        this.syncing.set(false);
        console.error(err);
        if (showToast) {
          this.state.showError('Erreur de synchronisation', 'Impossible de joindre le serveur.');
        }
      }
    });
  }

  syncAllData(): void {
    this.loadAllData(true);
  }

  recentInvoices(): InvoiceResponse[] {
    return this.allInvoices().slice(0, 5);
  }

  totalGrossVolume(): number {
    return this.stats()?.totalGrossVolume ?? 0;
  }

  totalCommissions(): number {
    return this.stats()?.totalPlatformCommission ?? 0;
  }

  totalNetPayout(): number {
    return this.stats()?.totalProviderPayout ?? 0;
  }

  paidCount(): number {
    return this.stats()?.paidCount ?? 0;
  }

  pendingCount(): number {
    return this.stats()?.pendingCount ?? 0;
  }

  pay(id: number): void {
    this.billingApi.payInvoice(id).subscribe({
      next: (updated) => {
        const ref = `FAC-2026-${String(id).padStart(3, '0')}`;
        this.state.showSuccess('Facture validée', `Facture ${ref} marquée comme PAID.`);
        if (this.selectedInvoice()?.id === id) this.selectedInvoice.set(updated);
        this.loadAllData();
      },
      error: (err) => this.state.showError('Erreur 409', err.error?.message || 'Erreur de transition.')
    });
  }

  cancel(id: number): void {
    this.billingApi.cancelInvoice(id).subscribe({
      next: (updated) => {
        const ref = `FAC-2026-${String(id).padStart(3, '0')}`;
        this.state.showSuccess('Facture annulée', `Facture ${ref} marquée comme CANCELLED.`);
        if (this.selectedInvoice()?.id === id) this.selectedInvoice.set(updated);
        this.loadAllData();
      },
      error: (err) => this.state.showError('Erreur 409', err.error?.message || 'Erreur de transition.')
    });
  }

  refund(id: number): void {
    this.billingApi.refundInvoice(id).subscribe({
      next: (updated) => {
        const ref = `FAC-2026-${String(id).padStart(3, '0')}`;
        this.state.showSuccess('Facture remboursée', `Facture ${ref} marquée comme REFUNDED.`);
        if (this.selectedInvoice()?.id === id) this.selectedInvoice.set(updated);
        this.loadAllData();
      },
      error: (err) => this.state.showError('Erreur 409', err.error?.message || 'Erreur de transition.')
    });
  }
}
