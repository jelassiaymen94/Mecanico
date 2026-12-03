import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { UserContextService } from '../../core/services/user-context.service';
import { AppStateService } from '../../core/services/state.service';
import { BillingApiService } from '../../core/services/billing.service';

@Component({
  selector: 'app-client-shell',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="client-layout">
      <!-- Front-Office Top Navbar -->
      <header class="top-nav">
        <div class="nav-container">
          <!-- Brand Logo -->
          <div class="nav-brand">
            <a routerLink="/client/home" class="brand-link">
              <div class="logo-mark">
                <span class="logo-symbol">M</span>
              </div>
              <div class="brand-text">
                <span class="brand-title">MECANICO</span>
                <span class="brand-sub">ASSISTANCE ROUTIÈRE</span>
              </div>
            </a>
          </div>

          <!-- Navigation Links -->
          <nav class="nav-links">
            <a routerLink="/client/home" routerLinkActive="active" [routerLinkActiveOptions]="{exact: true}" class="nav-item">
              <span class="nav-icon">🏠</span> Accueil
            </a>
            <a routerLink="/client/services" routerLinkActive="active" class="nav-item">
              <span class="nav-icon">🚗</span> Nos Services
            </a>
            <a routerLink="/client/quotes" routerLinkActive="active" class="nav-item">
              <span class="nav-icon">⚡</span> Devis &amp; Pass
            </a>
            <a routerLink="/client/invoices" routerLinkActive="active" class="nav-item">
              <span class="nav-icon">📄</span> Mes Factures
            </a>
          </nav>

          <!-- Right: Active Client Selector & Single Garage Switch -->
          <div class="nav-right">
            <div class="client-selector-wrap">
              <span class="client-avatar">👤</span>
              <select
                class="client-select"
                [ngModel]="selectedClientId()"
                (ngModelChange)="onClientChange($event)"
                aria-label="Conducteur actif"
              >
                <option *ngFor="let c of userContext.clients" [ngValue]="c.id">
                  {{ c.displayLabel }}
                </option>
              </select>
            </div>

            <a routerLink="/garage/dashboard" class="btn btn-outline btn-garage-link">
              Espace Garage →
            </a>
          </div>
        </div>
      </header>

      <!-- Main Client Content -->
      <main class="main-content">
        <router-outlet></router-outlet>
      </main>

      <!-- Minimalist Footer -->
      <footer class="app-footer">
        <div class="footer-container">
          <div class="footer-left">
            <span class="footer-brand">MECANICO</span>
            <span class="footer-separator">•</span>
            <span>Plateforme d'Assistance Routière en Tunisie</span>
          </div>
          <div class="footer-right">
            <a
              href="http://localhost:8086/swagger-ui.html"
              target="_blank"
              class="footer-doc-link"
            >
              API Docs
            </a>
          </div>
        </div>
      </footer>
    </div>
  `,
  styles: [`
    .client-layout {
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      background: var(--bg-canvas);
    }
    .top-nav {
      background: #FFFFFF;
      border-bottom: 1px solid var(--border-hairline);
      position: sticky;
      top: 0;
      z-index: 100;
      box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.03);
    }
    .nav-container {
      max-width: 1280px;
      margin: 0 auto;
      padding: 0 24px;
      height: 64px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
    }
    .nav-brand {
      display: flex;
      align-items: center;
    }
    .brand-link {
      display: flex;
      align-items: center;
      gap: 10px;
      text-decoration: none;
    }
    .logo-mark {
      width: 34px;
      height: 34px;
      background: var(--crimson-red);
      border-radius: 6px;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 2px 4px rgba(200, 30, 30, 0.25);
    }
    .logo-symbol {
      color: #FFFFFF;
      font-family: var(--font-heading);
      font-weight: 800;
      font-size: 18px;
      line-height: 1;
    }
    .brand-text {
      display: flex;
      flex-direction: column;
    }
    .brand-title {
      font-family: var(--font-heading);
      font-weight: 800;
      font-size: 15px;
      letter-spacing: -0.01em;
      color: var(--text-main);
      line-height: 1.1;
    }
    .brand-sub {
      font-size: 9px;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: var(--crimson-red);
      font-family: var(--font-mono);
    }
    .nav-links {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .nav-item {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 8px 14px;
      border-radius: 6px;
      font-size: 13px;
      font-weight: 600;
      color: var(--text-muted);
      text-decoration: none;
      transition: all 0.15s ease-in-out;
    }
    .nav-item:hover {
      color: var(--text-main);
      background: var(--bg-subtle);
    }
    .nav-item.active {
      color: var(--crimson-red);
      background: var(--crimson-light);
    }
    .nav-icon {
      font-size: 14px;
    }
    .nav-right {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .client-selector-wrap {
      display: flex;
      align-items: center;
      gap: 6px;
      background: var(--bg-subtle);
      border: 1px solid var(--border-hairline);
      border-radius: 6px;
      padding: 4px 10px;
    }
    .client-avatar {
      font-size: 13px;
    }
    .client-select {
      border: none;
      background: transparent;
      font-family: var(--font-body);
      font-size: 12px;
      font-weight: 600;
      color: var(--text-main);
      outline: none;
      cursor: pointer;
    }
    .btn-garage-link {
      font-size: 12px;
      font-weight: 700;
      padding: 7px 14px;
      border-color: var(--border-strong);
      background: #FFFFFF;
      color: var(--text-main);
    }
    .btn-garage-link:hover {
      background: #18181B;
      color: #FFFFFF;
      border-color: #18181B;
    }
    .main-content {
      flex: 1;
    }
    .app-footer {
      background: #FFFFFF;
      border-top: 1px solid var(--border-hairline);
      padding: 16px 0;
      font-size: 12px;
      color: var(--text-muted);
    }
    .footer-container {
      max-width: 1280px;
      margin: 0 auto;
      padding: 0 24px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
    }
    .footer-left {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .footer-brand {
      font-family: var(--font-heading);
      font-weight: 700;
      color: var(--text-main);
    }
    .footer-separator {
      color: var(--border-strong);
    }
    .footer-doc-link {
      color: var(--text-subtle);
      text-decoration: none;
      font-size: 12px;
    }
    .footer-doc-link:hover {
      color: var(--text-main);
      text-decoration: underline;
    }
    @media (max-width: 900px) {
      .nav-links {
        display: none;
      }
    }
  `]
})
export class ClientShellComponent implements OnInit {
  readonly userContext = inject(UserContextService);
  private readonly state = inject(AppStateService);
  private readonly billingApi = inject(BillingApiService);

  selectedClientId = signal<number>(this.userContext.selectedClientId);

  ngOnInit(): void {
    this.userContext.selectedClientId$.subscribe(id => {
      this.selectedClientId.set(id);
    });
  }

  onClientChange(clientId: number): void {
    const numericId = Number(clientId);
    this.userContext.setClientId(numericId);
    this.state.setClient(numericId);

    this.billingApi.getActiveSubscription(numericId).subscribe({
      next: (sub) => {
        const clientName = this.userContext.getClientName(numericId);
        const planText = sub.plan === 'FREE' ? 'Formule Standard' : `Pass ${sub.plan} (-${sub.discountPercent}%)`;
        this.state.showInfo('Conducteur actif', `${clientName} — ${planText}`);
      },
      error: () => {
        const clientName = this.userContext.getClientName(numericId);
        this.state.showInfo('Conducteur actif', clientName);
      }
    });
  }
}
