import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-services-catalog',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="services-page">
      
      <!-- Page Banner -->
      <section class="catalog-hero">
        <div class="page-container">
          <div class="banner-tag">OFFRE OFFICIELLE MECANICO 2026</div>
          <h1 class="page-title">Nos Prestations d'Assistance & Dépannage</h1>
          <p class="page-subtitle">
            Un catalogue complet de services automobiles opérés par des professionnels qualifiés partout en Tunisie. Barème kilométrique fixe à 2.50 TND/km.
          </p>
        </div>
      </section>

      <!-- Main Catalog Content -->
      <section class="catalog-content">
        <div class="page-container">
          
          <!-- Category Filter Bar -->
          <div class="filter-strip">
            <button
              class="filter-pill"
              [class.active]="selectedCategory() === 'ALL'"
              (click)="selectedCategory.set('ALL')"
            >
              Toutes les prestations (5)
            </button>
            <button
              class="filter-pill"
              [class.active]="selectedCategory() === 'TOW'"
              (click)="selectedCategory.set('TOW')"
            >
              🚛 Remorquage & Évacuation
            </button>
            <button
              class="filter-pill"
              [class.active]="selectedCategory() === 'MECHANIC'"
              (click)="selectedCategory.set('MECHANIC')"
            >
              🔧 Diagnostic & Mécanique
            </button>
            <button
              class="filter-pill"
              [class.active]="selectedCategory() === 'ENERGY'"
              (click)="selectedCategory.set('ENERGY')"
            >
              ⚡ Carburant & Électrique
            </button>
            <button
              class="filter-pill"
              [class.active]="selectedCategory() === 'PARKING'"
              (click)="selectedCategory.set('PARKING')"
            >
              🅿️ Gardiennage
            </button>
          </div>

          <!-- Services Grid -->
          <div class="services-list">
            <div
              *ngFor="let s of filteredServices()"
              class="card catalog-card"
            >
              <div class="card-left">
                <div class="icon-circle">{{ s.icon }}</div>
                <div class="card-main-info">
                  <div class="service-category-tag">{{ s.categoryLabel }}</div>
                  <h2 class="service-name">{{ s.name }}</h2>
                  <p class="service-desc">{{ s.description }}</p>

                  <div class="specs-grid">
                    <div class="spec-item">
                      <span class="spec-label">Temps d'arrivée moyen :</span>
                      <span class="spec-val font-bold text-emerald">{{ s.eta }}</span>
                    </div>
                    <div class="spec-item">
                      <span class="spec-label">Équipement embarqué :</span>
                      <span class="spec-val">{{ s.equipment }}</span>
                    </div>
                    <div class="spec-item">
                      <span class="spec-label">Zone couverte :</span>
                      <span class="spec-val">{{ s.coverage }}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div class="card-right">
                <div class="pricing-box">
                  <div class="price-header">TARIF OFFICIEL ATELIER</div>
                  <div class="price-main">
                    <span class="price-val mono-nums">{{ s.basePrice }}</span>
                    <span class="price-curr">TND</span>
                  </div>
                  <div class="price-rule">
                    + <span class="mono-nums">2.50 TND / km</span> parcouru
                  </div>
                  <div class="discount-hint">
                    Conducteurs Pass GOLD : <strong>-15%</strong> appliqué
                  </div>
                </div>

                <a
                  routerLink="/client/quotes"
                  [queryParams]="{ service: s.serviceType, label: s.shortLabel, basePrice: s.basePrice }"
                  class="btn btn-primary btn-block"
                >
                  ⚡ Simuler le devis de ce service
                </a>
              </div>
            </div>
          </div>

          <!-- FAQ Strip -->
          <div class="card faq-section">
            <h3 class="faq-title">Questions Fréquentes sur Nos Interventions</h3>
            <div class="faq-grid">
              <div class="faq-item">
                <h4 class="faq-q">Le devis en ligne est-il garanti ?</h4>
                <p class="faq-a">Oui, le devis généré par notre algorithme est bloqué pendant 2 heures sans aucune majoration cachée.</p>
              </div>
              <div class="faq-item">
                <h4 class="faq-q">Comment fonctionne la commission plateforme de 10% ?</h4>
                <p class="faq-a">La commission est prélevée automatiquement pour assurer le support, l'assurance de transport et la mise en relation avec nos garages certifiés.</p>
              </div>
              <div class="faq-item">
                <h4 class="faq-q">Puis-je me faire rembourser si le service est annulé ?</h4>
                <p class="faq-a">Toute facture PENDING peut être annulée sans frais. Les factures acquittées peuvent faire l'objet d'un remboursement immédiat selon les règles d'arbitrage MECANICO.</p>
              </div>
              <div class="faq-item">
                <h4 class="faq-q">Mon assurance auto prend-elle en charge le dépannage ?</h4>
                <p class="faq-a">Nos factures émises au format électronique comportent toutes les mentions légales exigées par les compagnies d'assurance tunisiennes.</p>
              </div>
            </div>
          </div>

        </div>
      </section>

    </div>
  `,
  styles: [`
    .services-page {
      display: flex;
      flex-direction: column;
    }
    .catalog-hero {
      background: #FFFFFF;
      padding: 48px 24px;
      border-bottom: 1px solid var(--border-hairline);
    }
    .page-container {
      max-width: 1280px;
      margin: 0 auto;
    }
    .banner-tag {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: var(--crimson-red);
      font-family: var(--font-mono);
      margin-bottom: 6px;
    }
    .page-title {
      font-size: 32px;
      font-weight: 800;
      margin-bottom: 8px;
    }
    .page-subtitle {
      font-size: 15px;
      color: var(--text-muted);
      max-width: 720px;
      line-height: 1.5;
    }

    .catalog-content {
      padding: 40px 24px 64px;
    }
    .filter-strip {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
      margin-bottom: 28px;
    }
    .filter-pill {
      padding: 8px 16px;
      background: #FFFFFF;
      border: 1px solid var(--border-hairline);
      border-radius: 9999px;
      font-size: 13px;
      font-weight: 600;
      color: var(--text-muted);
      cursor: pointer;
      transition: all 0.15s;
    }
    .filter-pill:hover {
      background: var(--bg-subtle);
      color: var(--text-main);
    }
    .filter-pill.active {
      background: var(--text-main);
      color: #FFFFFF;
      border-color: var(--text-main);
    }

    .services-list {
      display: flex;
      flex-direction: column;
      gap: 20px;
      margin-bottom: 48px;
    }
    .catalog-card {
      padding: 28px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 32px;
    }
    @media (max-width: 900px) {
      .catalog-card { flex-direction: column; align-items: stretch; }
    }

    .card-left {
      display: flex;
      gap: 24px;
      align-items: flex-start;
      flex: 1;
    }
    .icon-circle {
      width: 56px;
      height: 56px;
      border-radius: 12px;
      background: var(--crimson-light);
      border: 1px solid var(--crimson-border);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 28px;
      flex-shrink: 0;
    }
    .service-category-tag {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.06em;
      color: var(--crimson-red);
      font-family: var(--font-mono);
      margin-bottom: 4px;
    }
    .service-name {
      font-size: 20px;
      font-weight: 700;
      margin-bottom: 6px;
    }
    .service-desc {
      font-size: 13px;
      color: var(--text-muted);
      line-height: 1.5;
      margin-bottom: 16px;
      max-width: 650px;
    }
    .specs-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 12px;
      padding-top: 14px;
      border-top: 1px solid var(--border-hairline);
    }
    .spec-item {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .spec-label {
      font-size: 11px;
      color: var(--text-subtle);
    }
    .spec-val {
      font-size: 12px;
      color: var(--text-main);
    }
    .text-emerald { color: #059669; }

    .card-right {
      width: 260px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    @media (max-width: 900px) {
      .card-right { width: 100%; }
    }
    .pricing-box {
      background: #FAFAF9;
      border: 1px solid var(--border-hairline);
      border-radius: 6px;
      padding: 14px;
      text-align: center;
    }
    .price-header {
      font-size: 10px;
      font-weight: 700;
      color: var(--text-muted);
      letter-spacing: 0.05em;
    }
    .price-main {
      display: flex;
      align-items: baseline;
      justify-content: center;
      gap: 4px;
      margin: 4px 0;
    }
    .price-val {
      font-size: 32px;
      font-weight: 800;
      color: var(--text-main);
    }
    .price-curr {
      font-size: 14px;
      font-weight: 600;
      color: var(--text-muted);
    }
    .price-rule {
      font-size: 11px;
      color: var(--crimson-red);
      font-weight: 600;
    }
    .discount-hint {
      font-size: 11px;
      color: #059669;
      margin-top: 4px;
    }
    .btn-block { width: 100%; }

    /* FAQ */
    .faq-section {
      padding: 32px;
      background: #FFFFFF;
    }
    .faq-title {
      font-size: 18px;
      font-weight: 800;
      margin-bottom: 24px;
      padding-bottom: 12px;
      border-bottom: 1px solid var(--border-hairline);
    }
    .faq-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 24px;
    }
    @media (max-width: 768px) {
      .faq-grid { grid-template-columns: 1fr; }
    }
    .faq-q {
      font-size: 14px;
      font-weight: 700;
      margin-bottom: 6px;
    }
    .faq-a {
      font-size: 12px;
      color: var(--text-muted);
      line-height: 1.5;
    }
  `]
})
export class ServicesCatalogComponent {
  selectedCategory = signal<string>('ALL');

  readonly allServices = [
    {
      category: 'TOW',
      serviceType: 'TOW',
      shortLabel: 'Remorquage & Plateau',
      categoryLabel: 'REMORQUAGE ROUTIER',
      name: 'Remorquage & Évacuation sur Plateau',
      icon: '🚛',
      description: 'Prise en charge de tout type de véhicule immobilisé (panne moteur, accident, boîte bloquée). Treuillage sécurisé et transport vers le garage agréé de votre choix.',
      eta: '15 - 25 minutes',
      equipment: 'Plateau basculant 3.5T avec sangles 4 points',
      coverage: 'Grand Tunis, Autoroutes A1, A3, A4 & Routes Nationales',
      basePrice: 70
    },
    {
      category: 'MECHANIC',
      serviceType: 'MECHANIC',
      shortLabel: 'Dépannage Batterie',
      categoryLabel: 'MÉCANIQUE SUR SITE',
      name: 'Dépannage Batterie & Diagnostic Valise',
      icon: '🔧',
      description: 'Intervention d\'un mécanicien itinérant équipé d\'une valise de diagnostic multimarque pour identifier et résoudre les pannes électroniques ou de charge électrique.',
      eta: '20 - 30 minutes',
      equipment: 'Valise diagnostic OBD2 & Booster industriel 12/24V',
      coverage: 'Grand Tunis & Agglomérations côtières',
      basePrice: 50
    },
    {
      category: 'ENERGY',
      serviceType: 'FUEL',
      shortLabel: 'Livraison Carburant',
      categoryLabel: 'CARBURANT EXPRESS',
      name: 'Livraison d\'Urgence Carburant (Panne Sèche)',
      icon: '⛽',
      description: 'Livraison de 10 litres de carburant (Sans Plomb ou Gasoil 50) directement à l\'endroit de votre immobilisation avec amorçage du circuit si nécessaire.',
      eta: '15 - 20 minutes',
      equipment: 'Bidons homologués hydrocarbures + kit purge',
      coverage: 'Réseau autoroutier & Voies rapides',
      basePrice: 25
    },
    {
      category: 'ENERGY',
      serviceType: 'EV_CHARGING',
      shortLabel: 'Recharge Mobile VE',
      categoryLabel: 'VÉHICULES ÉLECTRIQUES',
      name: 'Recharge Mobile d\'Urgence pour Véhicules Électriques',
      icon: '⚡',
      description: 'Station mobile de dépannage haute tension injectant jusqu\'à 15 kWh pour vous permettre de rejoindre la station de charge la plus proche sans remorquage forcé.',
      eta: '25 - 35 minutes',
      equipment: 'Batterie tampon mobile 60kW DC / Type 2 & Combo CCS',
      coverage: 'Tunis, La Marsa, Lac 1 & 2, Ennasr',
      basePrice: 40
    },
    {
      category: 'PARKING',
      serviceType: 'PARKING',
      shortLabel: 'Gardiennage Sécurisé',
      categoryLabel: 'GARDIENNAGE SÉCURISÉ',
      name: 'Mise en Fourrière Privée & Stationnement Gardé',
      icon: '🅿️',
      description: 'Gardiennage temporaire de votre véhicule sous vidéosurveillance 24/7 en attendant l\'expertise de votre compagnie d\'assurance ou l\'accord de réparation.',
      eta: 'Prise en charge immédiate',
      equipment: 'Parc clos bitumé, gardiennage physique et caméras HD',
      coverage: 'Dépôt Charguia 2 & Dépôt Ariana',
      basePrice: 30
    }
  ];

  filteredServices() {
    if (this.selectedCategory() === 'ALL') {
      return this.allServices;
    }
    return this.allServices.filter(s => s.category === this.selectedCategory());
  }
}
