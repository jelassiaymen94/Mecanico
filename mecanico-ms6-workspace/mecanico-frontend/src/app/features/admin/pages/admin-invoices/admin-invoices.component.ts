import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BillingApiService } from '../../../../core/services/billing.service';
import { AppStateService } from '../../../../core/services/state.service';
import { UserContextService } from '../../../../core/services/user-context.service';
import { InvoiceResponse } from '../../../../core/models/billing.models';
import { ReceiptDrawerComponent } from '../../../billing/components/receipt-drawer/receipt-drawer.component';
import { RefCodePipe } from '../../../../shared/pipes/ref-code.pipe';

@Component({
  selector: 'app-admin-invoices',
  standalone: true,
  imports: [CommonModule, FormsModule, ReceiptDrawerComponent, RefCodePipe],
  template: `
    <div class="admin-invoices-page">
      
      <div class="page-top">
        <div>
          <div class="tag">REGISTRE COMPTABLE CENTRALISÉ</div>
          <h1 class="title">Gestion de Toutes les Factures Plateforme</h1>
        </div>
        <div class="top-actions">
          <input
            type="text"
            class="form-input search-box"
            placeholder="Rechercher par Réf. (FAC-2026-001) ou Service..."
            [(ngModel)]="searchQuery"
            (ngModelChange)="onSearchChange()"
          >
          <button class="btn btn-outline" (click)="loadInvoices()">
            🔄 Rafraîchir
          </button>
        </div>
      </div>

      <!-- Filter Controls Strip -->
      <div class="card filters-card">
        <div class="filter-group">
          <label class="filter-lbl">Statut Facture :</label>
          <div class="pills-row">
            <button
              class="pill"
              [class.active]="selectedStatus() === 'ALL'"
              (click)="setStatusFilter('ALL')"
            >
              Tous
            </button>
            <button
              class="pill"
              [class.active]="selectedStatus() === 'PENDING'"
              (click)="setStatusFilter('PENDING')"
            >
              En attente (PENDING)
            </button>
            <button
              class="pill"
              [class.active]="selectedStatus() === 'PAID'"
              (click)="setStatusFilter('PAID')"
            >
              Payées (PAID)
            </button>
            <button
              class="pill"
              [class.active]="selectedStatus() === 'REFUNDED'"
              (click)="setStatusFilter('REFUNDED')"
            >
              Remboursées (REFUNDED)
            </button>
            <button
              class="pill"
              [class.active]="selectedStatus() === 'CANCELLED'"
              (click)="setStatusFilter('CANCELLED')"
            >
              Annulées (CANCELLED)
            </button>
          </div>
        </div>
      </div>

      <!-- Invoices Ledger -->
      <div class="card table-card">
        <table class="admin-table">
          <thead>
            <tr>
              <th>Réf. Facture</th>
              <th>Service</th>
              <th>Conducteur</th>
              <th>Garage Partenaire</th>
              <th class="sortable-th" (click)="toggleSort('createdAt')">
                Date {{ getSortIndicator('createdAt') }}
              </th>
              <th class="text-right">Sous-total</th>
              <th class="text-right">Remise Pass</th>
              <th class="text-right">Commission (10%)</th>
              <th class="text-right">Net Prestataire</th>
              <th class="text-right sortable-th" (click)="toggleSort('total')">
                Total TTC {{ getSortIndicator('total') }}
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
              (click)="selectedInvoice.set(inv)"
              class="clickable-row"
            >
              <td>
                <span class="mono-nums font-bold">{{ inv.id | refCode:'FAC' }}</span>
              </td>
              <td>
                <span>{{ inv.quote?.serviceType || 'ASSISTANCE' }}</span>
              </td>
              <td>
                <span class="font-medium">{{ userContext.getClientName(inv.driverId) }}</span>
              </td>
              <td>
                <span class="text-muted">{{ userContext.getGarageName(inv.providerId) }}</span>
              </td>
              <td>
                <span class="mono-nums text-xs text-muted">{{ inv.createdAt | date:'dd/MM/yyyy HH:mm' }}</span>
              </td>
              <td class="text-right mono-nums">
                {{ inv.subtotal | number:'1.2-2' }} TND
              </td>
              <td class="text-right">
                <span *ngIf="inv.discountAmount > 0" class="badge badge-paid">
                  -{{ inv.discountAmount | number:'1.2-2' }} TND (-{{ inv.discountPercent }}%)
                </span>
                <span *ngIf="inv.discountAmount === 0" class="text-muted text-xs">—</span>
              </td>
              <td class="text-right mono-nums text-muted">
                {{ inv.commissionAmount | number:'1.2-2' }} TND
              </td>
              <td class="text-right mono-nums font-bold text-crimson">
                {{ inv.providerPayout | number:'1.2-2' }} TND
              </td>
              <td class="text-right mono-nums font-bold text-main">
                {{ inv.total | number:'1.2-2' }} TND
              </td>
              <td>
                <span class="badge" [ngClass]="'badge-' + inv.status.toLowerCase()">
                  {{ inv.status }}
                </span>
              </td>
              <td class="text-right" (click)="$event.stopPropagation()">
                <div class="table-actions">
                  <button
                    *ngIf="inv.status === 'PENDING' || inv.status === 'ISSUED'"
                    class="btn btn-sm btn-primary"
                    (click)="pay(inv.id)"
                  >
                    Valider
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
                    class="btn btn-sm btn-outline"
                    (click)="downloadPdf(inv.id)"
                  >
                    📄 PDF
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

      <!-- Receipt Drawer -->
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
    .admin-invoices-page {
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
    .top-actions {
      display: flex;
      gap: 12px;
      align-items: center;
    }
    .search-box {
      width: 320px;
      font-size: 13px;
    }

    .filters-card {
      padding: 14px 20px;
    }
    .filter-group {
      display: flex;
      align-items: center;
      gap: 14px;
    }
    .filter-lbl {
      font-size: 12px;
      font-weight: 700;
      color: var(--text-muted);
    }
    .pills-row {
      display: flex;
      gap: 6px;
    }
    .pill {
      padding: 6px 12px;
      background: #FFFFFF;
      border: 1px solid var(--border-hairline);
      border-radius: 6px;
      font-size: 12px;
      font-weight: 600;
      color: var(--text-muted);
      cursor: pointer;
      transition: all 0.15s;
    }
    .pill:hover {
      background: var(--bg-subtle);
      color: var(--text-main);
    }
    .pill.active {
      background: var(--text-main);
      color: #FFFFFF;
      border-color: var(--text-main);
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
    .clickable-row {
      cursor: pointer;
      transition: background 0.1s;
    }
    .clickable-row:hover {
      background: #FDFCFA;
    }
    .table-actions {
      display: flex;
      justify-content: flex-end;
      gap: 6px;
    }
    .btn-sm { padding: 4px 8px; font-size: 11px; }
    .text-crimson { color: var(--crimson-red); }
    .text-main { color: var(--text-main); }
    .sortable-th { cursor: pointer; user-select: none; }
    .sortable-th:hover { color: var(--crimson-red); }
    .pagination-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 12px 16px;
      border-top: 1px solid var(--border-hairline);
      background: #FAFAF9;
    }
    .pagination-info { font-size: 12px; color: var(--text-muted); }
    .pagination-btns { display: flex; gap: 8px; }
  `]
})
export class AdminInvoicesComponent implements OnInit {
  private readonly billingApi = inject(BillingApiService);
  readonly userContext = inject(UserContextService);
  readonly state = inject(AppStateService);

  invoices = signal<InvoiceResponse[]>([]);
  selectedInvoice = signal<InvoiceResponse | null>(null);
  selectedStatus = signal<string>('ALL');
  searchQuery = '';
  sortField = signal<string>('createdAt');
  sortDir = signal<'asc' | 'desc'>('desc');
  currentPage = signal<number>(0);
  totalPages = signal<number>(1);
  totalElements = signal<number>(0);

  ngOnInit(): void {
    this.loadInvoices();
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

  loadInvoices(): void {
    this.billingApi.searchInvoices({
      keyword: this.searchQuery,
      status: this.selectedStatus(),
      page: this.currentPage(),
      size: 10,
      sort: `${this.sortField()},${this.sortDir()}`
    }).subscribe({
      next: (page) => {
        this.invoices.set(page.content);
        this.totalPages.set(page.totalPages || 1);
        this.totalElements.set(page.totalElements);
      },
      error: (e) => console.error(e)
    });
  }

  downloadPdf(id: number): void {
    this.billingApi.triggerPdfDownload(id);
  }

  pay(id: number): void {
    this.billingApi.payInvoice(id).subscribe({
      next: (updated) => {
        const ref = `FAC-2026-${String(id).padStart(3, '0')}`;
        this.state.showSuccess('Facture Payée', `Facture ${ref} marquée PAID.`);
        this.loadInvoices();
        if (this.selectedInvoice()?.id === id) this.selectedInvoice.set(updated);
      },
      error: (err) => this.state.showError('Erreur 409', err.error?.message || 'Transition invalide.')
    });
  }

  cancel(id: number): void {
    this.billingApi.cancelInvoice(id).subscribe({
      next: (updated) => {
        const ref = `FAC-2026-${String(id).padStart(3, '0')}`;
        this.state.showSuccess('Facture Annulée', `Facture ${ref} marquée CANCELLED.`);
        this.loadInvoices();
        if (this.selectedInvoice()?.id === id) this.selectedInvoice.set(updated);
      },
      error: (err) => this.state.showError('Erreur 409', err.error?.message || 'Transition invalide.')
    });
  }

  refund(id: number): void {
    this.billingApi.refundInvoice(id).subscribe({
      next: (updated) => {
        const ref = `FAC-2026-${String(id).padStart(3, '0')}`;
        this.state.showSuccess('Facture Remboursée', `Facture ${ref} marquée REFUNDED.`);
        this.loadInvoices();
        if (this.selectedInvoice()?.id === id) this.selectedInvoice.set(updated);
      },
      error: (err) => this.state.showError('Erreur 409', err.error?.message || 'Transition invalide.')
    });
  }
}
