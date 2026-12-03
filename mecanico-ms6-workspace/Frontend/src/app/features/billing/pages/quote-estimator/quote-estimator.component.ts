import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { BillingApiService } from '../../../../core/services/billing.service';
import { AppStateService } from '../../../../core/services/state.service';
import { UserContextService } from '../../../../core/services/user-context.service';
import { RefCodePipe } from '../../../../shared/pipes/ref-code.pipe';
import {
  PlanType,
  QuoteRequest,
  QuoteResponse,
  ServiceType,
  SubscriptionResponse,
  Urgency
} from '../../../../core/models/billing.models';

@Component({
  selector: 'app-quote-estimator',
  standalone: true,
  imports: [CommonModule, FormsModule, RefCodePipe],
  template: `
    <div class="page-container">
      
      <!-- Page Header -->
      <div class="page-header">
        <div>
          <div class="page-pretitle">TARIFICATION & COÛTS D'INTERVENTION</div>
          <h1 class="page-title">Devis Express & Abonnements Roadside Pass</h1>
        </div>
        <div class="active-tier-pill" *ngIf="currentSubscription()">
          <span class="tier-label">Formule active :</span>
          <span class="badge" [ngClass]="'badge-' + currentSubscription()?.plan?.toLowerCase()">
            PASS {{ currentSubscription()?.plan }} (-{{ currentSubscription()?.discountPercent }}%)
          </span>
        </div>
      </div>

      <!-- Asymmetric Grid: Left = Quote Calculator, Right = Subscription Tiers -->
      <div class="split-layout">

        <!-- LEFT: Interactive Quote Calculator -->
        <div class="card quote-card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Simulateur de Devis d'Assistance</h2>
              <p class="card-desc">Barème officiel de dépannage kilométrique (2.50 TND / km).</p>
            </div>
            <span class="card-tag">TARIF ATELIER</span>
          </div>

          <div class="form-body">
            <!-- Service Type Selector -->
            <div class="form-group">
              <label class="form-label">Type de prestation</label>
              <div class="service-grid">
                <button
                  type="button"
                  *ngFor="let s of serviceOptions"
                  class="service-btn"
                  [class.active]="selectedService === s.type"
                  (click)="selectService(s.type, s.defaultPrice)"
                >
                  <span class="service-icon">{{ s.icon }}</span>
                  <span class="service-name">{{ s.label }}</span>
                  <span class="service-price mono-nums">{{ s.defaultPrice }} TND base</span>
                </button>
              </div>
            </div>

            <!-- Distance Slider -->
            <div class="form-group distance-box">
              <div class="distance-header">
                <label class="form-label">Distance d'intervention (km)</label>
                <div class="distance-badge mono-nums">{{ distanceKm }} km</div>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                step="1"
                class="distance-slider"
                [(ngModel)]="distanceKm"
                (ngModelChange)="recalculatePreview()"
              >
              <div class="slider-marks">
                <span>0 km</span>
                <span>Charguia (15 km)</span>
                <span>Hammamet (65 km)</span>
                <span>100 km</span>
              </div>
            </div>

            <!-- Urgency Radio Cards -->
            <div class="form-group">
              <label class="form-label">Degré d'urgence</label>
              <div class="urgency-grid">
                <button
                  type="button"
                  class="urgency-btn"
                  [class.active]="selectedUrgency === 'LOW'"
                  (click)="setUrgency('LOW')"
                >
                  <span class="urgency-title">Standard</span>
                  <span class="urgency-sub">Planifié (+0 TND)</span>
                </button>
                <button
                  type="button"
                  class="urgency-btn"
                  [class.active]="selectedUrgency === 'MEDIUM'"
                  (click)="setUrgency('MEDIUM')"
                >
                  <span class="urgency-title">Prioritaire</span>
                  <span class="urgency-sub">&lt; 45 min (+15 TND)</span>
                </button>
                <button
                  type="button"
                  class="urgency-btn urgency-btn-high"
                  [class.active]="selectedUrgency === 'HIGH'"
                  (click)="setUrgency('HIGH')"
                >
                  <span class="urgency-title">Urgence Absolue</span>
                  <span class="urgency-sub">Autoroute / Nuit (+30 TND)</span>
                </button>
              </div>
            </div>

            <!-- Base Price -->
            <div class="form-group">
              <label class="form-label">Prix de base forfaitaire (TND)</label>
              <input
                type="number"
                class="form-input mono-nums"
                [(ngModel)]="basePrice"
                (ngModelChange)="recalculatePreview()"
                min="0"
              >
            </div>

            <!-- Promo Code Input -->
            <div class="form-group">
              <label class="form-label">Code Promo (optionnel)</label>
              <div class="promo-row">
                <input
                  type="text"
                  class="form-input promo-input"
                  placeholder="Ex: MECANICO10 ou VIP20"
                  [(ngModel)]="promoCodeInput"
                >
                <button type="button" class="btn btn-outline" (click)="applyPromoCode()">
                  Appliquer
                </button>
              </div>
              <div class="promo-feedback" *ngIf="appliedPromoCode()">
                <span class="badge badge-paid">✓ {{ appliedPromoCode() }} (-{{ promoRatePercent() }}%) appliqué</span>
                <button type="button" class="btn-clear-promo" (click)="clearPromoCode()">Retirer</button>
              </div>
              <div class="promo-error" *ngIf="promoError()">{{ promoError() }}</div>
            </div>

            <!-- Real-time Itemized Receipt Preview -->
            <div class="receipt-preview">
              <div class="preview-title">Détail Prévisionnel du Devis</div>
              <div class="preview-line">
                <span>Prestation de base atelier</span>
                <span class="mono-nums">{{ basePrice | number:'1.2-2' }} TND</span>
              </div>
              <div class="preview-line">
                <span>Distance ({{ distanceKm }} km × 2.50 TND)</span>
                <span class="mono-nums">{{ previewDistancePrice | number:'1.2-2' }} TND</span>
              </div>
              <div class="preview-line" *ngIf="previewUrgencySurcharge > 0">
                <span>Majoration urgence ({{ selectedUrgency }})</span>
                <span class="mono-nums">+{{ previewUrgencySurcharge | number:'1.2-2' }} TND</span>
              </div>
              <div class="preview-line text-emerald font-bold" *ngIf="previewPromoDiscount > 0">
                <span>Remise Code Promo ({{ appliedPromoCode() }})</span>
                <span class="mono-nums">-{{ previewPromoDiscount | number:'1.2-2' }} TND</span>
              </div>
              <div class="divider-line"></div>
              <div class="preview-total">
                <span>Total Estimé</span>
                <span class="total-amount mono-nums">{{ previewTotal | number:'1.2-2' }} TND</span>
              </div>
            </div>

            <!-- Submit Button -->
            <button
              class="btn btn-primary btn-calc"
              (click)="generateQuote()"
              [disabled]="loadingQuote()"
            >
              {{ loadingQuote() ? 'Calcul en cours...' : '⚡ Générer & Enregistrer le Devis Officiel' }}
            </button>

            <!-- Success Card if saved -->
            <div class="saved-quote-box" *ngIf="lastSavedQuote()">
              <div class="saved-quote-header">
                <div>
                  <span class="badge badge-paid">DEVIS ENREGISTRÉ</span>
                  <h4 class="mt-1">Devis {{ lastSavedQuote()?.id | refCode:'DEV' }}</h4>
                </div>
                <div class="text-right">
                  <div class="text-xs text-muted">Valide 2 heures jusqu'à</div>
                  <div class="mono-nums font-bold">{{ lastSavedQuote()?.validUntil | date:'HH:mm' }}</div>
                </div>
              </div>
              <div class="saved-quote-action">
                <button
                  class="btn btn-primary btn-convert"
                  [disabled]="convertingQuote()"
                  (click)="convertQuoteToInvoice(lastSavedQuote()!)"
                >
                  {{ convertingQuote() ? 'Création de la facture...' : '📄 Convertir ce Devis en Facture' }}
                </button>
              </div>
            </div>

          </div>
        </div>

        <!-- RIGHT: Subscription Roadside Pass Tiers -->
        <div class="tier-container">
          <div class="tier-intro">
            <h2 class="tier-main-title">Abonnements MECANICO Roadside Pass</h2>
            <p class="tier-main-desc">
              Bénéficiez de remises immédiates sur chaque intervention de dépannage et accédez à notre réseau agréé.
            </p>
          </div>

          <div class="tiers-stack">
            
            <!-- FREE Pass -->
            <div class="card tier-card" [class.current-plan]="currentSubscription()?.plan === 'FREE'">
              <div class="tier-badge-row">
                <span class="tier-pill tier-pill-free">ACCÈS LIBRE</span>
                <span *ngIf="currentSubscription()?.plan === 'FREE'" class="active-now-tag">✓ Formule actuelle</span>
              </div>
              <div class="tier-price-row">
                <span class="price-val mono-nums">0</span>
                <span class="price-currency">TND / mois</span>
              </div>
              <ul class="perk-list">
                <li>✓ Accès aux interventions géolocalisées 24/7</li>
                <li>✓ Paiement à l'acte au barème standard</li>
                <li>✕ Aucune réduction tarifaire (0%)</li>
                <li>✕ File d'attente standard</li>
              </ul>
              <button
                class="btn btn-outline btn-tier"
                [disabled]="currentSubscription()?.plan === 'FREE'"
                (click)="activatePlan('FREE', 0)"
              >
                {{ currentSubscription()?.plan === 'FREE' ? 'Formule active' : 'Choisir la formule Free' }}
              </button>
            </div>

            <!-- SILVER Pass -->
            <div class="card tier-card" [class.current-plan]="currentSubscription()?.plan === 'SILVER'">
              <div class="tier-badge-row">
                <span class="tier-pill tier-pill-silver">PASS SILVER</span>
                <span *ngIf="currentSubscription()?.plan === 'SILVER'" class="active-now-tag">✓ Formule actuelle</span>
              </div>
              <div class="tier-price-row">
                <span class="price-val mono-nums">29</span>
                <span class="price-currency">TND / mois</span>
              </div>
              <ul class="perk-list">
                <li class="font-bold">✓ -5% de remise sur chaque facture de dépannage</li>
                <li>✓ Dépannage prioritaire en zone urbaine</li>
                <li>✓ Diagnostic électronique de base offert</li>
                <li>✓ Sans engagement, résiliable à tout moment</li>
              </ul>
              <button
                class="btn btn-primary btn-tier"
                [disabled]="currentSubscription()?.plan === 'SILVER'"
                (click)="activatePlan('SILVER', 29)"
              >
                {{ currentSubscription()?.plan === 'SILVER' ? 'Formule active' : 'Souscrire au Pass Silver (29 TND)' }}
              </button>
            </div>

            <!-- GOLD Pass (Best Value) -->
            <div class="card tier-card tier-card-gold" [class.current-plan]="currentSubscription()?.plan === 'GOLD'">
              <div class="gold-flag">RECOMMANDÉ CONDUCTEUR</div>
              <div class="tier-badge-row">
                <span class="tier-pill tier-pill-gold">PASS GOLD EXCELLENCE</span>
                <span *ngIf="currentSubscription()?.plan === 'GOLD'" class="active-now-tag gold-active">✓ Formule active</span>
              </div>
              <div class="tier-price-row">
                <span class="price-val mono-nums">59</span>
                <span class="price-currency">TND / mois</span>
              </div>
              <ul class="perk-list">
                <li class="font-bold gold-perk">✓ -15% de remise immédiate sur toutes les factures</li>
                <li>✓ Remorquage express & priorité absolue autoroute 24/7</li>
                <li>✓ Véhicule de remplacement temporaire sous conditions</li>
                <li>✓ Hotline mécanicien dédié & assistance juridique</li>
              </ul>
              <button
                class="btn btn-primary btn-gold btn-tier"
                [disabled]="currentSubscription()?.plan === 'GOLD'"
                (click)="activatePlan('GOLD', 59)"
              >
                {{ currentSubscription()?.plan === 'GOLD' ? 'Formule active' : 'Activer le Pass Gold (-15% de remise)' }}
              </button>
            </div>

          </div>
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
    .active-tier-pill {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 14px;
      background: #FFFFFF;
      border: 1px solid var(--border-hairline);
      border-radius: 9999px;
    }
    .tier-label {
      font-size: 12px;
      color: var(--text-muted);
    }
    .badge-gold {
      background: #FEF3C7;
      color: #92400E;
      border: 1px solid #FCD34D;
    }
    .badge-silver {
      background: #F1F5F9;
      color: #334155;
      border: 1px solid #CBD5E1;
    }
    .badge-free {
      background: #F4F4F5;
      color: #52525B;
      border: 1px solid #E4E4E7;
    }

    .split-layout {
      display: grid;
      grid-template-columns: 1.15fr 0.85fr;
      gap: 28px;
      align-items: start;
    }
    @media (max-width: 960px) {
      .split-layout { grid-template-columns: 1fr; }
    }

    .quote-card {
      padding: 28px;
    }
    .card-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      padding-bottom: 20px;
      border-bottom: 1px solid var(--border-hairline);
      margin-bottom: 24px;
    }
    .card-title {
      font-size: 18px;
      font-weight: 700;
    }
    .card-desc {
      font-size: 12px;
      color: var(--text-muted);
      margin-top: 2px;
    }
    .card-tag {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: var(--text-muted);
      background: var(--bg-subtle);
      padding: 4px 8px;
      border-radius: 4px;
      font-family: var(--font-mono);
    }
    .form-body {
      display: flex;
      flex-direction: column;
      gap: 20px;
    }
    .service-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
      gap: 8px;
      margin-top: 4px;
    }
    .service-btn {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 12px 8px;
      background: #FFFFFF;
      border: 1px solid var(--border-hairline);
      border-radius: 6px;
      cursor: pointer;
      transition: all 0.15s;
    }
    .service-btn:hover {
      background: var(--bg-subtle);
    }
    .service-btn.active {
      border-color: var(--crimson-red);
      background: var(--crimson-light);
    }
    .service-icon {
      font-size: 20px;
      margin-bottom: 4px;
    }
    .service-name {
      font-size: 11px;
      font-weight: 600;
      color: var(--text-main);
      text-align: center;
    }
    .service-price {
      font-size: 10px;
      color: var(--text-muted);
      margin-top: 2px;
    }

    .distance-box {
      background: #FAFAF9;
      padding: 16px;
      border-radius: 6px;
      border: 1px solid var(--border-hairline);
    }
    .distance-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 8px;
    }
    .distance-badge {
      font-size: 14px;
      font-weight: 700;
      color: var(--crimson-red);
    }
    .distance-slider {
      width: 100%;
      accent-color: var(--crimson-red);
      cursor: pointer;
    }
    .slider-marks {
      display: flex;
      justify-content: space-between;
      font-size: 10px;
      color: var(--text-subtle);
      margin-top: 4px;
    }

    .urgency-grid {
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      gap: 8px;
    }
    .urgency-btn {
      padding: 10px 12px;
      background: #FFFFFF;
      border: 1px solid var(--border-hairline);
      border-radius: 6px;
      cursor: pointer;
      text-align: left;
      display: flex;
      flex-direction: column;
      gap: 2px;
      transition: all 0.15s;
    }
    .urgency-btn:hover {
      background: var(--bg-subtle);
    }
    .urgency-btn.active {
      border-color: var(--crimson-red);
      background: var(--crimson-light);
    }
    .urgency-title {
      font-size: 12px;
      font-weight: 700;
      color: var(--text-main);
    }
    .urgency-sub {
      font-size: 10px;
      color: var(--text-muted);
    }

    .receipt-preview {
      background: #FAFAF9;
      border: 1px solid var(--border-hairline);
      border-radius: 6px;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .preview-title {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--text-muted);
      margin-bottom: 4px;
    }
    .preview-line {
      display: flex;
      justify-content: space-between;
      font-size: 13px;
      color: var(--text-muted);
    }
    .divider-line {
      border-top: 1px solid var(--border-hairline);
      margin: 4px 0;
    }
    .preview-total {
      display: flex;
      justify-content: space-between;
      font-size: 15px;
      font-weight: 700;
      color: var(--text-main);
    }
    .total-amount {
      color: var(--crimson-red);
      font-size: 17px;
    }

    .btn-calc {
      width: 100%;
      padding: 14px;
      font-size: 14px;
      margin-top: 4px;
    }

    .saved-quote-box {
      background: #FFFFFF;
      border: 1px solid #A7F3D0;
      border-radius: 6px;
      padding: 16px;
      margin-top: 12px;
    }
    .saved-quote-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .saved-quote-action {
      margin-top: 14px;
      display: flex;
      justify-content: flex-end;
    }
    .btn-convert {
      width: 100%;
      padding: 12px 16px;
      font-size: 13px;
      font-weight: 700;
    }

    /* Right column: Tiers */
    .tier-container {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .tier-intro {
      margin-bottom: 8px;
    }
    .tier-main-title {
      font-size: 18px;
      font-weight: 800;
    }
    .tier-main-desc {
      font-size: 12px;
      color: var(--text-muted);
      margin-top: 4px;
    }
    .tiers-stack {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .tier-card {
      padding: 20px;
      position: relative;
      transition: transform 0.15s, border-color 0.15s;
    }
    .tier-card:hover {
      border-color: var(--border-strong);
    }
    .tier-card.current-plan {
      border-color: var(--border-strong);
      box-shadow: 0 0 0 1px var(--border-strong);
    }
    .tier-card-gold {
      border-color: #FCD34D;
      background: #FFFDF7;
    }
    .tier-card-gold.current-plan {
      border-color: #F59E0B;
      box-shadow: 0 0 0 2px #FCD34D;
    }
    .gold-flag {
      position: absolute;
      top: -10px;
      right: 20px;
      background: #D97706;
      color: #FFFFFF;
      font-size: 9px;
      font-weight: 700;
      letter-spacing: 0.06em;
      padding: 2px 8px;
      border-radius: 4px;
      font-family: var(--font-mono);
    }
    .tier-badge-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 8px;
    }
    .tier-pill {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.05em;
      padding: 3px 8px;
      border-radius: 4px;
      font-family: var(--font-mono);
    }
    .tier-pill-free { background: #E4E4E7; color: #3F3F46; }
    .tier-pill-silver { background: #E2E8F0; color: #1E293B; }
    .tier-pill-gold { background: #FEF3C7; color: #B45309; }
    .active-now-tag {
      font-size: 11px;
      font-weight: 600;
      color: var(--status-paid-text);
    }
    .gold-active {
      color: #B45309;
    }
    .tier-price-row {
      display: flex;
      align-items: baseline;
      gap: 6px;
      margin-bottom: 12px;
    }
    .price-val {
      font-size: 26px;
      font-weight: 800;
      color: var(--text-main);
    }
    .price-currency {
      font-size: 12px;
      color: var(--text-muted);
    }
    .perk-list {
      list-style: none;
      display: flex;
      flex-direction: column;
      gap: 6px;
      font-size: 12px;
      color: var(--text-muted);
      margin-bottom: 16px;
    }
    .gold-perk {
      color: #B45309;
    }
    .btn-tier {
      width: 100%;
      padding: 10px;
      font-size: 13px;
    }
    .promo-row {
      display: flex;
      gap: 8px;
    }
    .promo-input {
      flex: 1;
      text-transform: uppercase;
      font-family: var(--font-mono);
    }
    .promo-feedback {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-top: 6px;
    }
    .btn-clear-promo {
      background: none;
      border: none;
      font-size: 11px;
      color: var(--text-muted);
      cursor: pointer;
      text-decoration: underline;
    }
    .promo-error {
      font-size: 12px;
      color: var(--crimson-red);
      margin-top: 4px;
      font-weight: 600;
    }
    .text-emerald { color: #059669; }
    .btn-gold {
      background: #D97706;
      border-color: #D97706;
    }
    .btn-gold:hover:not(:disabled) {
      background: #B45309;
    }
  `]
})
export class QuoteEstimatorComponent implements OnInit, OnDestroy {
  private readonly billingApi = inject(BillingApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly userContext = inject(UserContextService);
  readonly state = inject(AppStateService);

  private readonly subs = new Subscription();

  // Service options
  readonly serviceOptions = [
    { type: 'TOW' as ServiceType, label: 'Remorquage', icon: '🚛', defaultPrice: 70 },
    { type: 'MECHANIC' as ServiceType, label: 'Mécanique', icon: '🔧', defaultPrice: 50 },
    { type: 'FUEL' as ServiceType, label: 'Carburant', icon: '⛽', defaultPrice: 25 },
    { type: 'EV_CHARGING' as ServiceType, label: 'Recharge VE', icon: '⚡', defaultPrice: 40 },
    { type: 'PARKING' as ServiceType, label: 'Gardiennage', icon: '🅿️', defaultPrice: 30 }
  ];

  selectedService: ServiceType = 'TOW';
  distanceKm: number = 18;
  selectedUrgency: Urgency = 'HIGH';
  basePrice: number = 70;

  // Real-time Preview calculations
  previewDistancePrice: number = 45;
  previewUrgencySurcharge: number = 30;
  previewPromoDiscount: number = 0;
  previewTotal: number = 145;

  promoCodeInput: string = '';
  appliedPromoCode = signal<string | null>(null);
  promoRatePercent = signal<number>(0);
  promoError = signal<string | null>(null);

  loadingQuote = signal<boolean>(false);
  convertingQuote = signal<boolean>(false);
  lastSavedQuote = signal<QuoteResponse | null>(null);
  currentSubscription = signal<SubscriptionResponse | null>(null);

  ngOnInit(): void {
    this.subs.add(
      this.route.queryParams.subscribe(params => {
        const serviceParam = params['service'] as ServiceType | undefined;
        const basePriceParam = params['basePrice'] !== undefined ? Number(params['basePrice']) : undefined;
        const distanceParam = params['distanceKm'] !== undefined ? Number(params['distanceKm']) : undefined;

        if (serviceParam && this.serviceOptions.some(o => o.type === serviceParam)) {
          this.selectedService = serviceParam;
          const matched = this.serviceOptions.find(o => o.type === serviceParam);
          this.basePrice = (basePriceParam !== undefined && !isNaN(basePriceParam))
            ? basePriceParam
            : (matched?.defaultPrice ?? this.basePrice);
        } else if (basePriceParam !== undefined && !isNaN(basePriceParam)) {
          this.basePrice = basePriceParam;
        }

        if (distanceParam !== undefined && !isNaN(distanceParam)) {
          this.distanceKm = distanceParam;
        }

        this.recalculatePreview();
      })
    );

    this.subs.add(
      this.userContext.selectedClientId$.subscribe(clientId => {
        this.loadCurrentSubscription(clientId);
      })
    );
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  selectService(type: ServiceType, defaultPrice: number): void {
    this.selectedService = type;
    this.basePrice = defaultPrice;
    this.recalculatePreview();
  }

  setUrgency(urgency: Urgency): void {
    this.selectedUrgency = urgency;
    this.recalculatePreview();
  }

  applyPromoCode(): void {
    const code = this.promoCodeInput.trim().toUpperCase();
    this.promoError.set(null);
    if (!code) {
      this.clearPromoCode();
      return;
    }
    if (code === 'MECANICO10') {
      this.appliedPromoCode.set('MECANICO10');
      this.promoRatePercent.set(10);
      this.recalculatePreview();
      this.state.showSuccess('Code Promo appliqué', 'Réduction de 10% appliquée sur votre devis.');
    } else if (code === 'VIP20') {
      this.appliedPromoCode.set('VIP20');
      this.promoRatePercent.set(20);
      this.recalculatePreview();
      this.state.showSuccess('Code Promo appliqué', 'Réduction VIP de 20% appliquée sur votre devis.');
    } else {
      this.appliedPromoCode.set(null);
      this.promoRatePercent.set(0);
      this.promoError.set('Code promo invalide. Codes acceptés : MECANICO10, VIP20.');
      this.recalculatePreview();
    }
  }

  clearPromoCode(): void {
    this.promoCodeInput = '';
    this.appliedPromoCode.set(null);
    this.promoRatePercent.set(0);
    this.promoError.set(null);
    this.recalculatePreview();
  }

  recalculatePreview(): void {
    this.previewDistancePrice = Math.round(this.distanceKm * 2.5 * 100) / 100;
    this.previewUrgencySurcharge = this.selectedUrgency === 'HIGH' ? 30 : (this.selectedUrgency === 'MEDIUM' ? 15 : 0);
    const gross = Math.round((this.basePrice + this.previewDistancePrice + this.previewUrgencySurcharge) * 100) / 100;
    const rate = this.promoRatePercent() / 100;
    this.previewPromoDiscount = Math.round(gross * rate * 100) / 100;
    this.previewTotal = Math.round((gross - this.previewPromoDiscount) * 100) / 100;
  }

  loadCurrentSubscription(clientId: number = this.userContext.selectedClientId): void {
    this.billingApi.getActiveSubscription(clientId).subscribe({
      next: (sub) => {
        this.currentSubscription.set(sub);
      },
      error: (err) => {
        console.error('Error fetching subscription', err);
      }
    });
  }

  generateQuote(): void {
    this.loadingQuote.set(true);
    const typedPromo = this.promoCodeInput.trim();
    const req: QuoteRequest = {
      requestId: Math.floor(10000 + Math.random() * 90000),
      providerId: this.userContext.selectedProviderId,
      serviceType: this.selectedService,
      distanceKm: this.distanceKm,
      urgency: this.selectedUrgency,
      basePrice: this.basePrice,
      promoCode: this.appliedPromoCode() || (typedPromo ? typedPromo : undefined)
    };

    this.billingApi.calculateQuote(req).subscribe({
      next: (res) => {
        this.loadingQuote.set(false);
        this.lastSavedQuote.set(res);
        const ref = `DEV-2026-${String(res.id).padStart(3, '0')}`;
        this.state.showSuccess(
          `Devis ${ref} généré !`,
          `Montant total estimé : ${res.estimatedTotal.toFixed(2)} TND (Valide 2 heures)`
        );
      },
      error: (err) => {
        this.loadingQuote.set(false);
        this.state.showError('Erreur calcul de devis', err.error?.message || 'Impossible de joindre le service de devis.');
      }
    });
  }

  convertQuoteToInvoice(quote: QuoteResponse): void {
    this.convertingQuote.set(true);
    const invReq = {
      requestId: quote.requestId,
      providerId: quote.providerId,
      driverId: this.userContext.selectedClientId,
      quoteId: quote.id,
      subtotal: quote.estimatedTotal
    };

    this.billingApi.generateInvoice(invReq).subscribe({
      next: (inv) => {
        this.convertingQuote.set(false);
        const ref = `FAC-2026-${String(inv.id).padStart(3, '0')}`;
        this.state.showSuccess(
          'Facture créée avec succès !',
          `Facture ${ref} émise pour ${inv.total.toFixed(2)} TND.`
        );
        this.router.navigate(['/billing/invoices']);
      },
      error: (err) => {
        this.convertingQuote.set(false);
        this.state.showError('Échec génération facture', err.error?.message || 'Erreur lors de la facturation.');
      }
    });
  }

  activatePlan(plan: PlanType, monthlyFee: number): void {
    this.billingApi.createSubscription({
      userId: this.userContext.selectedClientId,
      userType: 'CLIENT',
      plan: plan,
      monthlyFee: monthlyFee,
      autoRenew: true
    }).subscribe({
      next: (sub) => {
        this.currentSubscription.set(sub);
        this.state.showSuccess(
          'Abonnement activé !',
          `Vous bénéficiez désormais de l'offre PASS ${sub.plan} (-${sub.discountPercent}% sur vos dépannages).`
        );
      },
      error: (err) => {
        this.state.showError('Erreur activation abonnement', err.error?.message || 'Impossible d\'activer le forfait.');
      }
    });
  }
}
