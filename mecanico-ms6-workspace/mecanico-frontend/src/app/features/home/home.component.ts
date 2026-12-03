import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <div class="home-page">
      
      <!-- HERO SECTION -->
      <section class="hero-section">
        <div class="hero-container">
          <div class="hero-content">
            <div class="hero-pill">
              <span class="live-pulse"></span>
              ASSISTANCE ROUTIÈRE GÉOLOCALISÉE 24H/24 & 7J/7
            </div>
            <h1 class="hero-title">
              En panne sur la route ? <br>
              <span class="text-crimson">MECANICO intervient</span> en moins de 30 minutes.
            </h1>
            <p class="hero-lead">
              La 1ère plateforme collaborative de dépannage automobile en Tunisie.
              Tarification transparente garantie à <strong>2.50 TND / km</strong>, réseau de plus de 150 garages partenaires agréés et facturation dématérialisée instantanée.
            </p>
            <div class="hero-cta-group">
              <a routerLink="/client/quotes" class="btn btn-primary btn-hero">
                ⚡ Calculer un Devis Express
              </a>
              <a routerLink="/client/services" class="btn btn-outline btn-hero">
                🚗 Découvrir nos Services
              </a>
              <a routerLink="/client/invoices" class="btn btn-ghost btn-hero">
                📄 Mes Factures Conducteur ↗
              </a>
            </div>
            
            <!-- Quick Feature Badges -->
            <div class="hero-guarantees">
              <div class="guarantee-item">
                <span class="guarantee-icon">⏱</span>
                <span>Arrivée moyenne en <strong>28 min</strong></span>
              </div>
              <div class="guarantee-item">
                <span class="guarantee-icon">🛡</span>
                <span>Réseau agréé certifié</span>
              </div>
              <div class="guarantee-item">
                <span class="guarantee-icon">💳</span>
                <span>Paiement en ligne sécurisé en TND</span>
              </div>
            </div>
          </div>

          <!-- Hero Visual Widget: Live SOS Simulator Preview -->
          <div class="hero-visual">
            <div class="card sos-card">
              <div class="sos-card-header">
                <div>
                  <div class="sos-tag">CENTRE DE SECOURS MECANICO</div>
                  <h3 class="sos-title">Demande d'Intervention Rapide</h3>
                </div>
                <span class="badge badge-pending">DISPONIBLE 24/7</span>
              </div>

              <div class="sos-simulation-body">
                <div class="sim-row">
                  <span class="sim-label">Position détectée :</span>
                  <span class="sim-val font-bold">Tunis — Autoroute A1 (Sortie Mornag)</span>
                </div>
                <div class="sim-row">
                  <span class="sim-label">Dépanneurs à proximité :</span>
                  <span class="sim-val text-emerald font-bold">4 véhicules en patrouille</span>
                </div>
                <div class="sim-row">
                  <span class="sim-label">Délai estimé :</span>
                  <span class="sim-val mono-nums">18 minutes</span>
                </div>

                <div class="sim-price-box">
                  <div class="sim-price-detail">
                    <span>Remorquage plateau (11 km) :</span>
                    <span class="mono-nums">70.00 + 27.50 TND</span>
                  </div>
                  <div class="sim-price-detail font-bold text-crimson">
                    <span>Estimation Totale TTC :</span>
                    <span class="mono-nums text-lg">97.50 TND</span>
                  </div>
                </div>

                <a
                  routerLink="/client/quotes"
                  [queryParams]="{ service: 'TOW', label: 'Remorquage & Plateau', basePrice: 70, distanceKm: 11 }"
                  class="btn btn-primary btn-block"
                >
                  🚨 Lancer la demande de dépannage
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- KPI METRICS STRIP -->
      <section class="kpi-strip-section">
        <div class="strip-container">
          <div class="metric-item">
            <div class="metric-val mono-nums">150+</div>
            <div class="metric-label">Garages & Dépanneuses Agréés</div>
          </div>
          <div class="metric-separator"></div>
          <div class="metric-item">
            <div class="metric-val mono-nums">&lt; 30 min</div>
            <div class="metric-label">Délai Moyen d'Arrivée sur Place</div>
          </div>
          <div class="metric-separator"></div>
          <div class="metric-item">
            <div class="metric-val mono-nums">2.50 <span class="unit">TND/km</span></div>
            <div class="metric-label">Tarif Kilométrique Transparent</div>
          </div>
          <div class="metric-separator"></div>
          <div class="metric-item">
            <div class="metric-val mono-nums">100%</div>
            <div class="metric-label">Couverture Grand Tunis & Autoroutes</div>
          </div>
        </div>
      </section>

      <!-- SERVICES PREVIEW SECTION ("MES SERVICES / NOS PRESTATIONS") -->
      <section class="services-section">
        <div class="section-container">
          <div class="section-header text-center">
            <div class="section-pretitle">CATALOGUE DES PRESTATIONS</div>
            <h2 class="section-title">Nos Services de Dépannage Routier</h2>
            <p class="section-desc">
              Du remorquage lourd à la recharge mobile de véhicule électrique, nos techniciens certifiés interviennent sur tout le territoire.
            </p>
          </div>

          <div class="services-grid">
            <div class="card service-card" *ngFor="let s of featuredServices">
              <div class="service-icon-box">{{ s.icon }}</div>
              <h3 class="service-card-title">{{ s.title }}</h3>
              <p class="service-card-desc">{{ s.description }}</p>
              
              <div class="service-price-tag">
                <span class="price-prefix">À partir de</span>
                <span class="price-number mono-nums">{{ s.basePrice }} TND</span>
              </div>

              <ul class="service-perks">
                <li *ngFor="let perk of s.perks">✓ {{ perk }}</li>
              </ul>

              <a
                routerLink="/client/quotes"
                [queryParams]="{ service: s.serviceType, label: s.shortLabel, basePrice: s.basePrice }"
                class="btn btn-outline btn-block"
              >
                Estimer mon devis →
              </a>
            </div>
          </div>

          <div class="text-center mt-8">
            <a routerLink="/client/services" class="btn btn-primary btn-lg">
              Consulter le Catalogue Complet des Services ↗
            </a>
          </div>
        </div>
      </section>

      <!-- HOW IT WORKS (COMMENT ÇA MARCHE) -->
      <section class="how-it-works-section">
        <div class="section-container">
          <div class="section-header text-center">
            <div class="section-pretitle">SIMPLICITÉ & SÉCURITÉ</div>
            <h2 class="section-title">Comment Fonctionne MECANICO ?</h2>
            <p class="section-desc">Une prise en charge en 4 étapes fluides, sans surprise sur le prix final.</p>
          </div>

          <div class="steps-grid">
            <div class="step-card">
              <div class="step-num mono-nums">01</div>
              <h4 class="step-title">Déclaration & Position</h4>
              <p class="step-desc">Indiquez la nature de votre panne (remorquage, batterie, carburant) et votre position géographique.</p>
            </div>
            <div class="step-card">
              <div class="step-num mono-nums">02</div>
              <h4 class="step-title">Devis Transparent Garanti</h4>
              <p class="step-desc">Notre algorithme calcule instantanément le tarif officiel (base + 2.50 TND/km + urgence). Le prix est bloqué 2 heures.</p>
            </div>
            <div class="step-card">
              <div class="step-num mono-nums">03</div>
              <h4 class="step-title">Dépannage sur Place</h4>
              <p class="step-desc">Le garage le plus proche prend en charge votre véhicule. Suivez l'arrivée de la dépanneuse sur la carte.</p>
            </div>
            <div class="step-card">
              <div class="step-num mono-nums">04</div>
              <h4 class="step-title">Règlement & Reçu Conforme</h4>
              <p class="step-desc">Payez en ligne ou par carte. Votre reçu détaillé d'intervention est immédiatement archivé dans votre espace client.</p>
            </div>
          </div>
        </div>
      </section>

      <!-- MEMBERSHIP ROADSIDE PASS CTA BANNER -->
      <section class="pass-banner-section">
        <div class="section-container">
          <div class="card pass-banner-card">
            <div class="pass-banner-text">
              <span class="badge badge-paid">NOUVEAU EN TUNISIE</span>
              <h2 class="banner-title">Adhérez au Pass Roadside GOLD (-15% sur toutes vos pannes)</h2>
              <p class="banner-desc">
                Pour seulement 59 TND / mois, bénéficiez de remorquages prioritaires 24/7 sur toutes les autoroutes et de 15% de remise systématique sur vos factures.
              </p>
            </div>
            <div class="pass-banner-action">
              <a routerLink="/client/quotes" class="btn btn-primary btn-lg">
                Activer mon Pass (-15%)
              </a>
            </div>
          </div>
        </div>
      </section>

    </div>
  `,
  styles: [`
    .home-page {
      display: flex;
      flex-direction: column;
    }

    /* Hero Section */
    .hero-section {
      background: linear-gradient(180deg, #FFFFFF 0%, var(--bg-canvas) 100%);
      padding: 64px 24px;
      border-bottom: 1px solid var(--border-hairline);
    }
    .hero-container {
      max-width: 1280px;
      margin: 0 auto;
      display: grid;
      grid-template-columns: 1.2fr 0.8fr;
      gap: 48px;
      align-items: center;
    }
    @media (max-width: 960px) {
      .hero-container { grid-template-columns: 1fr; gap: 32px; }
    }

    .hero-pill {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 6px 14px;
      background: var(--crimson-light);
      border: 1px solid var(--crimson-border);
      border-radius: 9999px;
      font-size: 11px;
      font-weight: 700;
      color: var(--crimson-red);
      font-family: var(--font-mono);
      margin-bottom: 18px;
    }
    .live-pulse {
      width: 8px;
      height: 8px;
      background: var(--crimson-red);
      border-radius: 50%;
      box-shadow: 0 0 0 0 rgba(200, 30, 30, 0.7);
      animation: pulse 1.5s infinite;
    }
    @keyframes pulse {
      0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(200, 30, 30, 0.7); }
      70% { transform: scale(1); box-shadow: 0 0 0 8px rgba(200, 30, 30, 0); }
      100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(200, 30, 30, 0); }
    }

    .hero-title {
      font-size: 42px;
      font-weight: 800;
      line-height: 1.15;
      letter-spacing: -0.03em;
      margin-bottom: 18px;
    }
    .text-crimson { color: var(--crimson-red); }

    .hero-lead {
      font-size: 16px;
      color: var(--text-muted);
      line-height: 1.6;
      margin-bottom: 28px;
    }
    .hero-cta-group {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      margin-bottom: 32px;
    }
    .btn-hero {
      padding: 12px 22px;
      font-size: 14px;
      font-weight: 700;
    }

    .hero-guarantees {
      display: flex;
      flex-wrap: wrap;
      gap: 20px;
      border-top: 1px solid var(--border-hairline);
      padding-top: 20px;
    }
    .guarantee-item {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 13px;
      color: var(--text-muted);
    }
    .guarantee-icon {
      font-size: 16px;
    }

    /* SOS Card in Hero */
    .sos-card {
      padding: 24px;
      border: 1px solid var(--border-hairline);
      box-shadow: var(--shadow-lg);
      background: #FFFFFF;
    }
    .sos-card-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 20px;
      padding-bottom: 14px;
      border-bottom: 1px solid var(--border-hairline);
    }
    .sos-tag {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: var(--crimson-red);
      font-family: var(--font-mono);
      margin-bottom: 2px;
    }
    .sos-title {
      font-size: 16px;
      font-weight: 700;
    }
    .sos-simulation-body {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .sim-row {
      display: flex;
      justify-content: space-between;
      font-size: 13px;
    }
    .sim-label { color: var(--text-muted); }
    .text-emerald { color: #059669; }
    .sim-price-box {
      background: #FAFAF9;
      border: 1px dashed var(--border-strong);
      padding: 14px;
      border-radius: 6px;
      margin: 8px 0;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .sim-price-detail {
      display: flex;
      justify-content: space-between;
      font-size: 13px;
    }
    .text-lg { font-size: 16px; }

    /* KPI Strip */
    .kpi-strip-section {
      background: #18181B;
      color: #FFFFFF;
      padding: 24px 0;
    }
    .strip-container {
      max-width: 1280px;
      margin: 0 auto;
      padding: 0 24px;
      display: flex;
      justify-content: space-around;
      align-items: center;
      flex-wrap: wrap;
      gap: 20px;
    }
    .metric-item {
      text-align: center;
    }
    .metric-val {
      font-size: 28px;
      font-weight: 800;
      color: #FFFFFF;
    }
    .unit {
      font-size: 14px;
      color: #A1A1AA;
    }
    .metric-label {
      font-size: 12px;
      color: #A1A1AA;
      margin-top: 2px;
    }
    .metric-separator {
      width: 1px;
      height: 36px;
      background: #27272A;
    }
    @media (max-width: 768px) {
      .metric-separator { display: none; }
    }

    /* Services Section */
    .services-section {
      padding: 64px 24px;
      background: var(--bg-canvas);
    }
    .section-container {
      max-width: 1280px;
      margin: 0 auto;
    }
    .section-header {
      margin-bottom: 40px;
    }
    .text-center { text-align: center; }
    .section-pretitle {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: var(--crimson-red);
      font-family: var(--font-mono);
      margin-bottom: 4px;
    }
    .section-title {
      font-size: 28px;
      font-weight: 800;
      margin-bottom: 8px;
    }
    .section-desc {
      font-size: 14px;
      color: var(--text-muted);
      max-width: 640px;
      margin: 0 auto;
    }

    .services-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 20px;
    }
    .service-card {
      padding: 24px;
      display: flex;
      flex-direction: column;
      transition: transform 0.15s, border-color 0.15s;
    }
    .service-card:hover {
      border-color: var(--crimson-border);
      transform: translateY(-2px);
    }
    .service-icon-box {
      font-size: 32px;
      margin-bottom: 14px;
    }
    .service-card-title {
      font-size: 16px;
      font-weight: 700;
      margin-bottom: 6px;
    }
    .service-card-desc {
      font-size: 12px;
      color: var(--text-muted);
      line-height: 1.5;
      margin-bottom: 16px;
      flex: 1;
    }
    .service-price-tag {
      display: flex;
      align-items: baseline;
      gap: 6px;
      margin-bottom: 14px;
      padding-top: 12px;
      border-top: 1px solid var(--border-hairline);
    }
    .price-prefix {
      font-size: 11px;
      color: var(--text-muted);
    }
    .price-number {
      font-size: 18px;
      font-weight: 800;
      color: var(--text-main);
    }
    .service-perks {
      list-style: none;
      font-size: 12px;
      color: var(--text-muted);
      margin-bottom: 18px;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .btn-block { width: 100%; }
    .mt-8 { margin-top: 32px; }
    .btn-lg { padding: 12px 28px; font-size: 14px; }

    /* How it works */
    .how-it-works-section {
      padding: 64px 24px;
      background: #FFFFFF;
      border-top: 1px solid var(--border-hairline);
      border-bottom: 1px solid var(--border-hairline);
    }
    .steps-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 24px;
    }
    .step-card {
      padding: 24px;
      background: var(--bg-canvas);
      border: 1px solid var(--border-hairline);
      border-radius: 8px;
    }
    .step-num {
      font-size: 24px;
      font-weight: 800;
      color: var(--crimson-red);
      margin-bottom: 10px;
    }
    .step-title {
      font-size: 15px;
      font-weight: 700;
      margin-bottom: 6px;
    }
    .step-desc {
      font-size: 12px;
      color: var(--text-muted);
      line-height: 1.5;
    }

    /* Pass Banner */
    .pass-banner-section {
      padding: 48px 24px 64px;
      background: var(--bg-canvas);
    }
    .pass-banner-card {
      padding: 36px 40px;
      background: #FFFFFF;
      border: 2px solid #FCD34D;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 24px;
    }
    .pass-banner-text {
      max-width: 680px;
    }
    .banner-title {
      font-size: 22px;
      font-weight: 800;
      margin-top: 8px;
      margin-bottom: 6px;
    }
    .banner-desc {
      font-size: 14px;
      color: var(--text-muted);
      line-height: 1.5;
    }
  `]
})
export class HomeComponent {
  readonly featuredServices = [
    {
      serviceType: 'TOW',
      shortLabel: 'Remorquage & Plateau',
      title: 'Remorquage Plateau Sécurisé',
      icon: '🚛',
      description: 'Prise en charge de tout type de véhicule (citadine, berline, SUV, utilitaire) sur remorqueuse homologuée.',
      basePrice: 70,
      perks: ['Intervention 24/7 autoroutes & ville', 'Attelage sans dommage', 'Calcul kilométrique garanti']
    },
    {
      serviceType: 'MECHANIC',
      shortLabel: 'Dépannage Batterie',
      title: 'Diagnostic & Réparation Mobile',
      icon: '🔧',
      description: 'Dépannage sur place : valise diagnostic multimarque, batterie à plat, démarreur, courroie et petites pièces.',
      basePrice: 50,
      perks: ['Mécaniciens diplômés', 'Booster 12V/24V pro', 'Remplacement immédiat pièces d\'usure']
    },
    {
      serviceType: 'FUEL',
      shortLabel: 'Livraison Carburant',
      title: 'Livraison Urgente de Carburant',
      icon: '⛽',
      description: 'Panne sèche ? Un patrouilleur vous apporte 10 litres de carburant (Essence ou Gasoil) directement à votre arrêt.',
      basePrice: 25,
      perks: ['Arrivée express sous 25 min', 'Carburant de qualité certifié', 'Purge circuit injection si besoin']
    },
    {
      serviceType: 'EV_CHARGING',
      shortLabel: 'Recharge Mobile VE',
      title: 'Recharge Mobile Véhicule Électrique',
      icon: '⚡',
      description: 'Unité mobile de recharge rapide pour véhicules hybrides et 100% électriques en panne de batterie haute tension.',
      basePrice: 40,
      perks: ['Connecteurs CCS Combo 2 & Type 2', 'Recharge 20-30 km d\'autonomie', 'Assistance spécifique haute tension']
    }
  ];
}
