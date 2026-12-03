import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import { BillingApiService } from '../../../../core/services/billing.service';
import { AppStateService } from '../../../../core/services/state.service';
import { UserContextService } from '../../../../core/services/user-context.service';
import { ProviderRevenueResponse } from '../../../../core/models/billing.models';
import { RefCodePipe } from '../../../../shared/pipes/ref-code.pipe';

@Component({
  selector: 'app-provider-revenue',
  standalone: true,
  imports: [CommonModule, RefCodePipe],
  template: `
    <div class="page-container">
      
      <!-- Page Header -->
      <div class="page-header">
        <div>
          <div class="page-pretitle">TABLEAU DE BORD FINANCIER ATELIER</div>
          <h1 class="page-title">Revenus & Commissions Prestataire</h1>
        </div>

        <div class="provider-selector">
          <span class="sel-label">Atelier sélectionné :</span>
          <div class="sel-buttons">
            <button
              *ngFor="let g of userContext.garages"
              class="sel-btn"
              [class.active]="selectedProviderId() === g.id"
              (click)="changeProvider(g.id)"
            >
              {{ g.name }}
            </button>
          </div>
        </div>
      </div>

      <!-- Loading State -->
      <div *ngIf="loading()" class="loading-state">
        <div class="spinner"></div>
        <p>Calcul des commissions et volume en direct...</p>
      </div>

      <!-- Dashboard Content -->
      <div *ngIf="!loading() && revenue()" class="dashboard-content">
        
        <!-- Top KPI 4-Strip -->
        <div class="kpi-grid">
          
          <div class="card kpi-card">
            <div class="kpi-tag">VOLUME BRUT TOTAL</div>
            <div class="kpi-val mono-nums">{{ revenue()?.grossVolume | number:'1.2-2' }} <span class="tnd">TND</span></div>
            <div class="kpi-sub">Total facturé aux conducteurs</div>
          </div>

          <div class="card kpi-card">
            <div class="kpi-tag">COMMISSIONS PLATEFORME (10%)</div>
            <div class="kpi-val mono-nums text-muted">{{ revenue()?.totalCommissions | number:'1.2-2' }} <span class="tnd">TND</span></div>
            <div class="kpi-sub">Frais de mise en relation MECANICO</div>
          </div>

          <div class="card kpi-card kpi-card-net">
            <div class="kpi-tag text-crimson">NET REVERSÉ PRESTATAIRE</div>
            <div class="kpi-val mono-nums text-crimson">{{ revenue()?.netPayout | number:'1.2-2' }} <span class="tnd">TND</span></div>
            <div class="kpi-sub">Disponible pour virement bancaire</div>
          </div>

          <div class="card kpi-card">
            <div class="kpi-tag">INTERVENTIONS RÉGLÉES</div>
            <div class="kpi-val mono-nums">{{ revenue()?.paidInvoicesCount }}</div>
            <div class="kpi-sub">Factures au statut PAID</div>
          </div>

        </div>

        <!-- Revenue Split Visualization Bar -->
        <div class="card split-bar-card">
          <div class="split-bar-header">
            <span class="bar-title">Répartition des flux financiers sur le volume brut</span>
            <span class="mono-nums text-xs">Total: {{ revenue()?.grossVolume | number:'1.2-2' }} TND</span>
          </div>
          <div class="split-bar">
            <div class="split-portion portion-payout" style="width: 90%" title="90% Net Prestataire">
              <span>90% Net Prestataire ({{ revenue()?.netPayout | number:'1.2-2' }} TND)</span>
            </div>
            <div class="split-portion portion-commission" style="width: 10%" title="10% Commission Plateforme">
              <span>10%</span>
            </div>
          </div>
        </div>

        <!-- Interventions Breakdown Table -->
        <div class="card table-card">
          <div class="table-card-header">
            <div>
              <h3 class="table-title">Détail des reversements par intervention réglée</h3>
              <p class="table-desc">Calcul strict basé sur le statut PAID validé par la machine d'état MS6.</p>
            </div>
            <span class="badge badge-paid">{{ revenue()?.paidInvoicesCount }} FACTURES PAYÉES</span>
          </div>

          <div *ngIf="revenue()?.paidInvoices?.length === 0" class="empty-table-state">
            <p>Aucune facture payée pour ce prestataire pour le moment.</p>
          </div>

          <table *ngIf="(revenue()?.paidInvoices?.length ?? 0) > 0" class="revenue-table">
            <thead>
              <tr>
                <th>Réf. Facture</th>
                <th>Service</th>
                <th>Conducteur</th>
                <th>Date d'encaissement</th>
                <th class="text-right">Montant Brut</th>
                <th class="text-right">Commission (10%)</th>
                <th class="text-right">Net Prestataire</th>
                <th>Statut</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let inv of revenue()?.paidInvoices">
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
                  <span class="mono-nums text-muted">{{ inv.paidAt | date:'dd/MM/yyyy HH:mm' }}</span>
                </td>
                <td class="text-right mono-nums font-medium">
                  {{ inv.total | number:'1.2-2' }} TND
                </td>
                <td class="text-right mono-nums text-muted">
                  -{{ inv.commissionAmount | number:'1.2-2' }} TND
                </td>
                <td class="text-right mono-nums font-bold text-crimson">
                  {{ inv.providerPayout | number:'1.2-2' }} TND
                </td>
                <td>
                  <span class="badge badge-paid">PAID</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

      </div>

    </div>
  `,
  styles: [`
    .page-container {
      max-width: 1280px;
      margin: 0 auto;
      padding: 32px 24px;
    }
    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      margin-bottom: 28px;
    }
    .page-pretitle {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: var(--crimson-red);
      font-family: var(--font-mono);
      margin-bottom: 4px;
    }
    .page-title {
      font-size: 24px;
      font-weight: 800;
      color: var(--text-main);
    }
    .provider-selector {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .sel-label {
      font-size: 12px;
      color: var(--text-muted);
    }
    .sel-buttons {
      display: flex;
      background: var(--bg-card);
      border: 1px solid var(--border-hairline);
      border-radius: 6px;
      padding: 2px;
    }
    .sel-btn {
      padding: 6px 12px;
      font-size: 12px;
      font-weight: 600;
      border: none;
      background: none;
      color: var(--text-muted);
      cursor: pointer;
      border-radius: 4px;
      transition: all 0.15s;
    }
    .sel-btn.active {
      background: var(--bg-subtle);
      color: var(--text-main);
    }

    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
      gap: 16px;
      margin-bottom: 20px;
    }
    .kpi-card {
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .kpi-card-net {
      border-color: var(--crimson-border);
      background: #FFFDFD;
    }
    .kpi-tag {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.06em;
      color: var(--text-muted);
      font-family: var(--font-mono);
    }
    .kpi-val {
      font-size: 28px;
      font-weight: 800;
      color: var(--text-main);
    }
    .tnd {
      font-size: 14px;
      font-weight: 600;
      color: var(--text-muted);
    }
    .kpi-sub {
      font-size: 12px;
      color: var(--text-muted);
    }

    .split-bar-card {
      padding: 16px 20px;
      margin-bottom: 24px;
    }
    .split-bar-header {
      display: flex;
      justify-content: space-between;
      margin-bottom: 8px;
    }
    .bar-title {
      font-size: 12px;
      font-weight: 700;
      color: var(--text-muted);
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .split-bar {
      height: 24px;
      display: flex;
      border-radius: 6px;
      overflow: hidden;
      font-size: 11px;
      font-weight: 700;
      font-family: var(--font-mono);
    }
    .portion-payout {
      background: #059669;
      color: #FFFFFF;
      display: flex;
      align-items: center;
      padding-left: 12px;
    }
    .portion-commission {
      background: #18181B;
      color: #FFFFFF;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .table-card {
      overflow: hidden;
    }
    .table-card-header {
      padding: 20px 24px;
      border-bottom: 1px solid var(--border-hairline);
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .table-title {
      font-size: 16px;
      font-weight: 700;
    }
    .table-desc {
      font-size: 12px;
      color: var(--text-muted);
      margin-top: 2px;
    }
    .revenue-table {
      width: 100%;
      border-collapse: collapse;
      text-align: left;
    }
    .revenue-table th {
      background: #FAFAF9;
      padding: 12px 20px;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--text-muted);
      border-bottom: 1px solid var(--border-hairline);
    }
    .revenue-table td {
      padding: 14px 20px;
      border-bottom: 1px solid var(--border-hairline);
      font-size: 13px;
    }
    .text-crimson {
      color: var(--crimson-red);
    }
    .empty-table-state {
      padding: 32px;
      text-align: center;
      color: var(--text-muted);
      font-size: 13px;
    }

    .loading-state {
      padding: 48px;
      text-align: center;
      color: var(--text-muted);
    }
    .spinner {
      width: 32px;
      height: 32px;
      border: 3px solid var(--border-hairline);
      border-top-color: var(--crimson-red);
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
      margin: 0 auto 12px;
    }
    @keyframes spin {
      to { transform: rotate(360deg); }
    }
  `]
})
export class ProviderRevenueComponent implements OnInit, OnDestroy {
  private readonly billingApi = inject(BillingApiService);
  readonly userContext = inject(UserContextService);
  readonly state = inject(AppStateService);

  private readonly subs = new Subscription();

  selectedProviderId = signal<number>(this.userContext.selectedProviderId);
  revenue = signal<ProviderRevenueResponse | null>(null);
  loading = signal<boolean>(false);

  ngOnInit(): void {
    this.subs.add(
      this.userContext.selectedProviderId$.subscribe(id => {
        this.selectedProviderId.set(id);
        this.loadRevenue(id);
      })
    );
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  changeProvider(id: number): void {
    this.userContext.setProviderId(id);
    this.state.setProvider(id);
  }

  loadRevenue(providerId: number = this.selectedProviderId()): void {
    this.loading.set(true);
    this.billingApi.getProviderRevenue(providerId).subscribe({
      next: (data) => {
        this.loading.set(false);
        this.revenue.set(data);
      },
      error: (err) => {
        this.loading.set(false);
        this.state.showError('Erreur calcul revenus', err.error?.message || 'Erreur API Gateway.');
      }
    });
  }
}
