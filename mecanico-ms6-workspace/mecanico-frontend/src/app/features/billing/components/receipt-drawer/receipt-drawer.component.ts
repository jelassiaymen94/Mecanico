import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { InvoiceResponse } from '../../../../core/models/billing.models';
import { RefCodePipe } from '../../../../shared/pipes/ref-code.pipe';
import { UserContextService } from '../../../../core/services/user-context.service';
import { BillingApiService } from '../../../../core/services/billing.service';

@Component({
  selector: 'app-receipt-drawer',
  standalone: true,
  imports: [CommonModule, RefCodePipe],
  template: `
    <div class="drawer-backdrop" *ngIf="invoice" (click)="close.emit()">
      <div class="drawer-panel" (click)="$event.stopPropagation()">
        
        <!-- Header -->
        <div class="drawer-header">
          <div>
            <div class="receipt-tag">REÇU D'INTERVENTION AUTOMOBILE</div>
            <h3 class="receipt-title">Facture {{ invoice.id | refCode:'FAC' }}</h3>
          </div>
          <button class="btn-close" (click)="close.emit()">✕</button>
        </div>

        <!-- Receipt Body (Workshop Paper Style) -->
        <div class="receipt-paper">
          <div class="paper-top">
            <div class="brand-row">
              <span class="brand-name">MECANICO ASSISTANCE</span>
              <span class="badge" [ngClass]="'badge-' + invoice.status.toLowerCase()">{{ invoice.status }}</span>
            </div>
            <div class="paper-meta">
              <div>Référence : <span class="mono-nums font-bold">{{ invoice.id | refCode:'FAC' }}</span></div>
              <div>Conducteur : <span class="font-bold">{{ userContext.getClientName(invoice.driverId) }}</span></div>
              <div>Prestataire : <span>{{ userContext.getGarageName(invoice.providerId) }}</span></div>
              <div>Date d'émission : <span class="mono-nums">{{ invoice.createdAt | date:'dd/MM/yyyy HH:mm' }}</span></div>
              <div *ngIf="invoice.paidAt" class="paid-date">Règlement : <span class="mono-nums">{{ invoice.paidAt | date:'dd/MM/yyyy HH:mm' }}</span></div>
            </div>
          </div>

          <div class="divider-dashed"></div>

          <!-- Service breakdown -->
          <div class="line-items" *ngIf="invoice.quote">
            <div class="item-row">
              <div>
                <div class="item-name">{{ getServiceLabel(invoice.quote.serviceType) }}</div>
                <div class="item-detail">Prestation de base atelier</div>
              </div>
              <div class="mono-nums">{{ invoice.quote.basePrice | number:'1.2-2' }} TND</div>
            </div>

            <div class="item-row">
              <div>
                <div class="item-name">Déplacement & Remorquage</div>
                <div class="item-detail">{{ invoice.quote.distanceKm }} km × 2.50 TND/km</div>
              </div>
              <div class="mono-nums">{{ invoice.quote.distancePrice | number:'1.2-2' }} TND</div>
            </div>

            <div class="item-row" *ngIf="invoice.quote.urgencySurcharge > 0">
              <div>
                <div class="item-name">Majoration Urgence ({{ invoice.quote.urgency }})</div>
                <div class="item-detail">Intervention express prioritaire</div>
              </div>
              <div class="mono-nums">+{{ invoice.quote.urgencySurcharge | number:'1.2-2' }} TND</div>
            </div>
          </div>

          <div class="divider-dashed"></div>

          <!-- Financial Calculation Summary -->
          <div class="calc-rows">
            <div class="calc-row">
              <span class="label">Sous-total brut</span>
              <span class="value mono-nums">{{ invoice.subtotal | number:'1.2-2' }} TND</span>
            </div>

            <div class="calc-row discount-row" *ngIf="invoice.discountAmount > 0">
              <span class="label">Remise Abonnement Pass ({{ invoice.discountPercent }}%)</span>
              <span class="value mono-nums">-{{ invoice.discountAmount | number:'1.2-2' }} TND</span>
            </div>

            <div class="calc-row total-row">
              <span class="label">Total Conducteur TTC</span>
              <span class="value mono-nums">{{ invoice.total | number:'1.2-2' }} TND</span>
            </div>
          </div>

          <!-- Provider & Platform Breakdown Section -->
          <div class="platform-ledger">
            <div class="ledger-title">Ventilation Comptable Plateforme</div>
            <div class="ledger-row">
              <span>Commission Plateforme ({{ (invoice.commissionRate * 100) | number:'1.0-0' }}%)</span>
              <span class="mono-nums text-muted">{{ invoice.commissionAmount | number:'1.2-2' }} TND</span>
            </div>
            <div class="ledger-row">
              <span>Net Reversé Prestataire</span>
              <span class="mono-nums font-bold text-dark">{{ invoice.providerPayout | number:'1.2-2' }} TND</span>
            </div>
          </div>

          <div class="paper-footer">
            <p>Document comptable officiel — MECANICO Assistance Routière.</p>
            <p>TVA non applicable selon l'art. 19 du code des obligations.</p>
          </div>
        </div>

        <!-- Action Drawer Footer -->
        <div class="drawer-actions">
          <button
            *ngIf="invoice.status === 'PENDING' || invoice.status === 'ISSUED'"
            class="btn btn-primary btn-block"
            (click)="pay.emit(invoice.id)"
          >
            💳 Payer maintenant ({{ invoice.total | number:'1.2-2' }} TND)
          </button>

          <button
            *ngIf="invoice.status === 'PENDING' || invoice.status === 'DRAFT'"
            class="btn btn-outline btn-block text-crimson"
            (click)="cancel.emit(invoice.id)"
          >
            🚫 Annuler la facture
          </button>

          <button
            *ngIf="invoice.status === 'PAID'"
            class="btn btn-outline btn-block"
            (click)="refund.emit(invoice.id)"
          >
            ↩ Demander le remboursement
          </button>

          <button
            class="btn btn-outline btn-block"
            (click)="downloadPdf(invoice.id)"
          >
            📄 Télécharger PDF
          </button>
        </div>

      </div>
    </div>
  `,
  styles: [`
    .drawer-backdrop {
      position: fixed;
      top: 0;
      left: 0;
      width: 100vw;
      height: 100vh;
      background: rgba(24, 24, 27, 0.4);
      z-index: 1000;
      display: flex;
      justify-content: flex-end;
      animation: fadeIn 0.15s ease-out;
    }
    .drawer-panel {
      width: 460px;
      max-width: 90vw;
      height: 100%;
      background: #FFFFFF;
      box-shadow: -10px 0 25px rgba(0, 0, 0, 0.1);
      display: flex;
      flex-direction: column;
      animation: slideLeft 0.25s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .drawer-header {
      padding: 20px 24px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1px solid var(--border-hairline);
    }
    .receipt-tag {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: var(--crimson-red);
      font-family: var(--font-mono);
      margin-bottom: 2px;
    }
    .receipt-title {
      font-size: 18px;
      font-weight: 700;
      color: var(--text-main);
    }
    .btn-close {
      background: none;
      border: none;
      font-size: 18px;
      color: var(--text-muted);
      cursor: pointer;
      padding: 6px;
      border-radius: 4px;
    }
    .btn-close:hover {
      background: var(--bg-subtle);
      color: var(--text-main);
    }
    .receipt-paper {
      flex: 1;
      overflow-y: auto;
      padding: 24px;
      background: #FAFAF9;
      margin: 16px;
      border: 1px solid var(--border-hairline);
      border-radius: 6px;
    }
    .brand-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;
    }
    .brand-name {
      font-family: var(--font-heading);
      font-weight: 800;
      font-size: 14px;
      color: var(--text-main);
      letter-spacing: 0.02em;
    }
    .paper-meta {
      font-size: 12px;
      color: var(--text-muted);
      line-height: 1.6;
    }
    .paid-date {
      color: var(--status-paid-text);
      font-weight: 600;
    }
    .divider-dashed {
      border-top: 1px dashed var(--border-strong);
      margin: 16px 0;
    }
    .line-items {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .item-row {
      display: flex;
      justify-content: space-between;
      font-size: 13px;
    }
    .item-name {
      font-weight: 600;
      color: var(--text-main);
    }
    .item-detail {
      font-size: 11px;
      color: var(--text-muted);
    }
    .calc-rows {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .calc-row {
      display: flex;
      justify-content: space-between;
      font-size: 13px;
      color: var(--text-muted);
    }
    .discount-row {
      color: var(--status-paid-text);
      font-weight: 600;
    }
    .total-row {
      font-size: 16px;
      font-weight: 700;
      color: var(--text-main);
      padding-top: 8px;
      border-top: 1px solid var(--border-hairline);
    }
    .platform-ledger {
      margin-top: 20px;
      padding: 12px;
      background: #FFFFFF;
      border: 1px solid var(--border-hairline);
      border-radius: 6px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .ledger-title {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--text-muted);
      margin-bottom: 4px;
    }
    .ledger-row {
      display: flex;
      justify-content: space-between;
      font-size: 12px;
    }
    .paper-footer {
      margin-top: 24px;
      text-align: center;
      font-size: 10px;
      color: var(--text-subtle);
      line-height: 1.5;
    }
    .drawer-actions {
      padding: 16px 24px;
      border-top: 1px solid var(--border-hairline);
      display: flex;
      flex-direction: column;
      gap: 10px;
      background: #FFFFFF;
    }
    .btn-block {
      width: 100%;
      padding: 12px;
      font-size: 14px;
    }
    .text-crimson {
      color: var(--crimson-red);
      border-color: var(--crimson-border);
    }
    .text-crimson:hover {
      background: var(--crimson-light);
    }
    @keyframes fadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }
    @keyframes slideLeft {
      from { transform: translateX(100%); }
      to { transform: translateX(0); }
    }
  `]
})
export class ReceiptDrawerComponent {
  readonly userContext = inject(UserContextService);
  private readonly billingApi = inject(BillingApiService);

  @Input() invoice: InvoiceResponse | null = null;
  @Output() close = new EventEmitter<void>();
  @Output() pay = new EventEmitter<number>();
  @Output() cancel = new EventEmitter<number>();
  @Output() refund = new EventEmitter<number>();

  downloadPdf(id: number): void {
    this.billingApi.triggerPdfDownload(id);
  }

  getServiceLabel(type: string): string {
    switch (type) {
      case 'TOW': return 'Dépannage & Remorquage routier';
      case 'MECHANIC': return 'Réparation & Diagnostic mécanique sur place';
      case 'FUEL': return 'Livraison urgente de carburant';
      case 'EV_CHARGING': return 'Recharge mobile d\'urgence VE';
      case 'PARKING': return 'Stationnement & Gardiennage sécurisé';
      default: return type;
    }
  }
}
