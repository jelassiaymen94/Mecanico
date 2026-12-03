import { Component, OnDestroy, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { BillingApiService } from '../../../../core/services/billing.service';
import { AppStateService } from '../../../../core/services/state.service';
import { UserContextService } from '../../../../core/services/user-context.service';
import { InvoiceResponse } from '../../../../core/models/billing.models';
import { ReceiptDrawerComponent } from '../../components/receipt-drawer/receipt-drawer.component';
import { RefCodePipe } from '../../../../shared/pipes/ref-code.pipe';

@Component({
  selector: 'app-invoice-ledger',
  standalone: true,
  imports: [CommonModule, FormsModule, ReceiptDrawerComponent, RefCodePipe],
  template: `
    <div class="page-container">
      
      <!-- Page Header -->
      <div class="page-header">
        <div>
          <div class="page-pretitle">REGISTRE COMPTABLE & FACTURATION</div>
          <h1 class="page-title">Mes Factures d'Intervention</h1>
        </div>

        <div class="header-actions">
          <input
            type="text"
            class="form-input search-input"
            placeholder="Rechercher (FAC-2026-001, TOW...)"
            [(ngModel)]="searchKeyword"
            (ngModelChange)="onSearchChange()"
          >
          <div class="active-driver-pill">
            <span>Conducteur :</span>
            <strong>{{ userContext.getClientName(activeClientId()) }}</strong>
          </div>
          <button class="btn btn-outline" (click)="loadInvoices()">
            🔄 Actualiser
          </button>
        </div>
      </div>

      <!-- Filter Tabs Strip -->
      <div class="tabs-strip">
        <button
          class="tab-btn"
          [class.active]="selectedStatus() === 'ALL'"
          (click)="setStatusFilter('ALL')"
        >
          Toutes
        </button>
        <button
          class="tab-btn"
          [class.active]="selectedStatus() === 'PENDING'"
          (click)="setStatusFilter('PENDING')"
        >
          <span class="status-dot dot-pending"></span>
          En attente / PENDING
        </button>
        <button
          class="tab-btn"
          [class.active]="selectedStatus() === 'PAID'"
          (click)="setStatusFilter('PAID')"
        >
          <span class="status-dot dot-paid"></span>
          Payées / PAID
        </button>
        <button
          class="tab-btn"
          [class.active]="selectedStatus() === 'REFUNDED'"
          (click)="setStatusFilter('REFUNDED')"
        >
          <span class="status-dot dot-refunded"></span>
          Remboursées
        </button>
        <button
          class="tab-btn"
          [class.active]="selectedStatus() === 'CANCELLED'"
          (click)="setStatusFilter('CANCELLED')"
        >
          <span class="status-dot dot-cancelled"></span>
          Annulées
        </button>
      </div>

      <!-- Invoices Ledger Card -->
      <div class="card table-card">
        <div *ngIf="loading()" class="loading-state">
          <div class="spinner"></div>
          <p>Chargement des factures en direct...</p>
        </div>

        <div *ngIf="!loading() && invoices().length === 0" class="empty-state">
          <div class="empty-icon">📂</div>
          <h3>Aucune facture trouvée</h3>
          <p>Aucune intervention ne correspond aux critères sélectionnés.</p>
        </div>

        <table *ngIf="!loading() && invoices().length > 0" class="ledger-table">
          <thead>
            <tr>
              <th>Réf. Facture</th>
              <th>Demande / Service</th>
              <th>Prestataire</th>
              <th class="sortable-th" (click)="toggleSort('createdAt')">
                Date d'émission {{ getSortIndicator('createdAt') }}
              </th>
              <th class="text-right">Sous-total</th>
              <th class="text-right">Remise Pass</th>
              <th class="text-right sortable-th" (click)="toggleSort('total')">
                Montant Total {{ getSortIndicator('total') }}
              </th>
              <th class="sortable-th" (click)="toggleSort('status')">
                Statut {{ getSortIndicator('status') }}
              </th>
              <th class="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr
              *ngFor="let inv of invoices()"
              (click)="openReceipt(inv)"
              class="clickable-row"
              [class.selected-row]="selectedInvoice()?.id === inv.id"
            >
              <td>
                <span class="inv-id mono-nums">{{ inv.id | refCode:'FAC' }}</span>
              </td>
              <td>
                <div class="service-cell">
                  <span class="service-icon">{{ getServiceIcon(inv.quote?.serviceType) }}</span>
                  <div>
                    <div class="service-title">{{ getServiceLabel(inv.quote?.serviceType) }}</div>
                    <div class="text-xs text-muted" *ngIf="inv.quote">
                      Distance : {{ inv.quote.distanceKm }} km
                    </div>
                  </div>
                </div>
              </td>
              <td>
                <span class="provider-label">{{ userContext.getGarageName(inv.providerId) }}</span>
              </td>
              <td>
                <span class="date-label mono-nums">{{ inv.createdAt | date:'dd/MM/yyyy HH:mm' }}</span>
              </td>
              <td class="text-right mono-nums">
                {{ inv.subtotal | number:'1.2-2' }} TND
              </td>
              <td class="text-right">
                <span *ngIf="inv.discountAmount > 0" class="discount-pill mono-nums">
                  -{{ inv.discountAmount | number:'1.2-2' }} TND (-{{ inv.discountPercent }}%)
                </span>
                <span *ngIf="inv.discountAmount === 0" class="text-muted text-xs">—</span>
              </td>
              <td class="text-right">
                <span class="total-cell mono-nums">{{ inv.total | number:'1.2-2' }} TND</span>
              </td>
              <td>
                <span class="badge" [ngClass]="'badge-' + inv.status.toLowerCase()">
                  {{ inv.status }}
                </span>
              </td>
              <td class="text-right" (click)="$event.stopPropagation()">
                <div class="action-buttons">
                  <button
                    *ngIf="inv.status === 'PENDING' || inv.status === 'ISSUED'"
                    class="btn btn-sm btn-primary"
                    (click)="payInvoice(inv.id)"
                    title="Payer la facture"
                  >
                    💳 Payer
                  </button>

                  <button
                    *ngIf="inv.status === 'PENDING' || inv.status === 'DRAFT'"
                    class="btn btn-sm btn-outline text-crimson"
                    (click)="cancelInvoice(inv.id)"
                    title="Annuler l'intervention"
                  >
                    ✕ Annuler
                  </button>

                  <button
                    *ngIf="inv.status === 'PAID'"
                    class="btn btn-sm btn-outline"
                    (click)="refundInvoice(inv.id)"
                    title="Demander remboursement"
                  >
                    ↩ Rembourser
                  </button>

                  <button
                    class="btn btn-sm btn-outline"
                    (click)="downloadPdf(inv.id)"
                    title="Télécharger le reçu PDF"
                  >
                    📄 PDF
                  </button>

                  <button
                    class="btn btn-sm btn-ghost"
                    (click)="openReceipt(inv)"
                    title="Voir le reçu"
                  >
                    Reçu ↗
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>

        <!-- Pagination Bar -->
        <div class="pagination-bar" *ngIf="totalPages() > 0">
          <span class="pagination-info mono-nums">
            Page {{ currentPage() + 1 }} / {{ totalPages() }} • {{ totalElements() }} facture(s)
          </span>
          <div class="pagination-btns">
            <button
              class="btn btn-sm btn-outline"
              [disabled]="currentPage() === 0"
              (click)="goToPage(currentPage() - 1)"
            >
              ← Précédent
            </button>
            <button
              class="btn btn-sm btn-outline"
              [disabled]="currentPage() + 1 >= totalPages()"
              (click)="goToPage(currentPage() + 1)"
            >
              Suivant →
            </button>
          </div>
        </div>
      </div>

      <!-- Receipt Detail Drawer Modal -->
      <app-receipt-drawer
        [invoice]="selectedInvoice()"
        (close)="selectedInvoice.set(null)"
        (pay)="payInvoice($event)"
        (cancel)="cancelInvoice($event)"
        (refund)="refundInvoice($event)"
      ></app-receipt-drawer>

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
      margin-bottom: 24px;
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
    .header-actions {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }
    .search-input {
      width: 240px;
      font-size: 13px;
    }
    .sortable-th {
      cursor: pointer;
      user-select: none;
    }
    .sortable-th:hover {
      color: var(--crimson-red);
    }
    .pagination-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 12px 16px;
      border-top: 1px solid var(--border-hairline);
      background: #FAFAF9;
    }
    .pagination-info {
      font-size: 12px;
      color: var(--text-muted);
    }
    .pagination-btns {
      display: flex;
      gap: 8px;
    }
    .active-driver-pill {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 7px 12px;
      background: #FFFFFF;
      border: 1px solid var(--border-hairline);
      border-radius: 6px;
      font-size: 12px;
      color: var(--text-muted);
    }
    .active-driver-pill strong {
      color: var(--text-main);
    }

    .tabs-strip {
      display: flex;
      gap: 8px;
      margin-bottom: 16px;
      overflow-x: auto;
      padding-bottom: 4px;
    }
    .tab-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 8px 14px;
      background: var(--bg-card);
      border: 1px solid var(--border-hairline);
      border-radius: 6px;
      font-size: 12px;
      font-weight: 600;
      color: var(--text-muted);
      cursor: pointer;
      transition: all 0.15s;
    }
    .tab-btn:hover {
      background: var(--bg-subtle);
      color: var(--text-main);
    }
    .tab-btn.active {
      background: var(--text-main);
      color: #FFFFFF;
      border-color: var(--text-main);
    }
    .status-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
    }
    .dot-pending { background: #D97706; }
    .dot-paid { background: #059669; }
    .dot-refunded { background: #4F46E5; }
    .dot-cancelled { background: #DC2626; }

    .table-card {
      overflow: hidden;
    }
    .ledger-table {
      width: 100%;
      border-collapse: collapse;
      text-align: left;
    }
    .ledger-table th {
      background: #FAFAF9;
      padding: 12px 16px;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--text-muted);
      border-bottom: 1px solid var(--border-hairline);
    }
    .ledger-table td {
      padding: 14px 16px;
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
    .selected-row {
      background: var(--crimson-light);
    }
    .inv-id {
      font-weight: 700;
      color: var(--text-main);
      letter-spacing: 0.02em;
    }
    .service-cell {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .service-icon {
      font-size: 18px;
    }
    .service-title {
      font-weight: 600;
      color: var(--text-main);
    }
    .provider-label {
      font-size: 12px;
      font-weight: 600;
      color: var(--text-muted);
    }
    .date-label {
      font-size: 12px;
      color: var(--text-muted);
    }
    .discount-pill {
      font-size: 11px;
      font-weight: 700;
      color: #059669;
      background: #ECFDF5;
      padding: 2px 6px;
      border-radius: 4px;
    }
    .total-cell {
      font-size: 14px;
      font-weight: 700;
      color: var(--text-main);
    }
    .action-buttons {
      display: flex;
      justify-content: flex-end;
      align-items: center;
      gap: 6px;
    }
    .btn-sm {
      padding: 5px 10px;
      font-size: 12px;
    }
    .text-crimson {
      color: var(--crimson-red);
      border-color: var(--crimson-border);
    }
    .text-crimson:hover {
      background: var(--crimson-light);
    }

    .loading-state, .empty-state {
      padding: 48px;
      text-align: center;
      color: var(--text-muted);
    }
    .empty-icon {
      font-size: 32px;
      margin-bottom: 8px;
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
export class InvoiceLedgerComponent implements OnInit, OnDestroy {
  private readonly billingApi = inject(BillingApiService);
  readonly userContext = inject(UserContextService);
  readonly state = inject(AppStateService);

  private readonly subs = new Subscription();

  activeClientId = signal<number>(this.userContext.selectedClientId);
  invoices = signal<InvoiceResponse[]>([]);
  selectedInvoice = signal<InvoiceResponse | null>(null);
  loading = signal<boolean>(false);

  selectedStatus = signal<string>('ALL');
  searchKeyword: string = '';
  sortField = signal<string>('createdAt');
  sortDir = signal<'asc' | 'desc'>('desc');
  currentPage = signal<number>(0);
  totalPages = signal<number>(1);
  totalElements = signal<number>(0);

  ngOnInit(): void {
    this.subs.add(
      this.userContext.selectedClientId$.subscribe(clientId => {
        this.activeClientId.set(clientId);
        this.selectedInvoice.set(null);
        this.currentPage.set(0);
        this.loadInvoices(clientId);
      })
    );
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  setStatusFilter(status: string): void {
    this.selectedStatus.set(status);
    this.currentPage.set(0);
    this.loadInvoices();
  }

  onSearchChange(): void {
    this.currentPage.set(0);
    this.loadInvoices();
  }

  toggleSort(field: string): void {
    if (this.sortField() === field) {
      this.sortDir.set(this.sortDir() === 'asc' ? 'desc' : 'asc');
    } else {
      this.sortField.set(field);
      this.sortDir.set('asc');
    }
    this.loadInvoices();
  }

  getSortIndicator(field: string): string {
    if (this.sortField() !== field) return '↕';
    return this.sortDir() === 'asc' ? '↑' : '↓';
  }

  goToPage(page: number): void {
    this.currentPage.set(page);
    this.loadInvoices();
  }

  loadInvoices(clientId: number = this.userContext.selectedClientId): void {
    this.loading.set(true);
    this.billingApi.searchInvoices({
      driverId: clientId,
      keyword: this.searchKeyword,
      status: this.selectedStatus(),
      page: this.currentPage(),
      size: 10,
      sort: `${this.sortField()},${this.sortDir()}`
    }).subscribe({
      next: (page) => {
        this.loading.set(false);
        this.invoices.set(page.content);
        this.totalPages.set(page.totalPages || 1);
        this.totalElements.set(page.totalElements);
      },
      error: (err) => {
        this.loading.set(false);
        this.state.showError('Erreur chargement factures', err.error?.message || 'Erreur API Gateway.');
      }
    });
  }

  downloadPdf(id: number): void {
    this.billingApi.triggerPdfDownload(id);
  }

  openReceipt(invoice: InvoiceResponse): void {
    this.selectedInvoice.set(invoice);
  }

  payInvoice(id: number): void {
    this.billingApi.payInvoice(id).subscribe({
      next: (updated) => {
        const ref = `FAC-2026-${String(id).padStart(3, '0')}`;
        this.state.showSuccess(
          'Facture réglée !',
          `La facture ${ref} de ${updated.total.toFixed(2)} TND est maintenant enregistrée comme PAID.`
        );
        this.updateInvoiceInList(updated);
        if (this.selectedInvoice()?.id === id) {
          this.selectedInvoice.set(updated);
        }
      },
      error: (err) => {
        this.state.showError(
          'Paiement refusé (409 Conflict)',
          err.error?.message || 'Transition de statut interdite par la machine à états.'
        );
      }
    });
  }

  cancelInvoice(id: number): void {
    this.billingApi.cancelInvoice(id).subscribe({
      next: (updated) => {
        const ref = `FAC-2026-${String(id).padStart(3, '0')}`;
        this.state.showSuccess(
          'Facture annulée !',
          `La facture ${ref} est passée au statut CANCELLED.`
        );
        this.updateInvoiceInList(updated);
        if (this.selectedInvoice()?.id === id) {
          this.selectedInvoice.set(updated);
        }
      },
      error: (err) => {
        this.state.showError(
          'Annulation refusée (409 Conflict)',
          err.error?.message || 'Seules les factures PENDING ou DRAFT peuvent être annulées.'
        );
      }
    });
  }

  refundInvoice(id: number): void {
    this.billingApi.refundInvoice(id).subscribe({
      next: (updated) => {
        const ref = `FAC-2026-${String(id).padStart(3, '0')}`;
        this.state.showSuccess(
          'Remboursement effectué !',
          `La facture ${ref} a été remboursée (statut REFUNDED).`
        );
        this.updateInvoiceInList(updated);
        if (this.selectedInvoice()?.id === id) {
          this.selectedInvoice.set(updated);
        }
      },
      error: (err) => {
        this.state.showError(
          'Remboursement refusé (409 Conflict)',
          err.error?.message || 'Seules les factures payées (PAID) peuvent être remboursées.'
        );
      }
    });
  }

  private updateInvoiceInList(updated: InvoiceResponse): void {
    this.invoices.update(list => list.map(item => item.id === updated.id ? updated : item));
  }

  getServiceIcon(type?: string): string {
    switch (type) {
      case 'TOW': return '🚛';
      case 'MECHANIC': return '🔧';
      case 'FUEL': return '⛽';
      case 'EV_CHARGING': return '⚡';
      case 'PARKING': return '🅿️';
      default: return '🚗';
    }
  }

  getServiceLabel(type?: string): string {
    switch (type) {
      case 'TOW': return 'Dépannage & Remorquage';
      case 'MECHANIC': return 'Réparation Mécanique';
      case 'FUEL': return 'Livraison Carburant';
      case 'EV_CHARGING': return 'Recharge VE Mobile';
      case 'PARKING': return 'Gardiennage';
      default: return 'Assistance Routière';
    }
  }
}
