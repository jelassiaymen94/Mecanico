import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { UserContextService } from '../../core/services/user-context.service';
import { AppStateService } from '../../core/services/state.service';

@Component({
  selector: 'app-garage-shell',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="garage-shell">
      <!-- Dark Left Sidebar -->
      <aside class="garage-sidebar">
        <div class="sidebar-header">
          <div class="sidebar-logo">
            <span class="logo-box">M</span>
            <div>
              <div class="brand-title">MECANICO</div>
              <div class="brand-subtitle">ESPACE GARAGE</div>
            </div>
          </div>
        </div>

        <nav class="sidebar-menu">
          <div class="menu-group-label">GESTION ATELIER</div>

          <a routerLink="/garage/dashboard" routerLinkActive="active" class="sidebar-item">
            <span class="item-icon">📊</span>
            <span class="item-text">Tableau de Bord</span>
          </a>

          <a routerLink="/garage/invoices" routerLinkActive="active" class="sidebar-item">
            <span class="item-icon">📄</span>
            <span class="item-text">Toutes les Factures</span>
          </a>

          <a routerLink="/garage/quotes" routerLinkActive="active" class="sidebar-item">
            <span class="item-icon">⚡</span>
            <span class="item-text">Devis Atelier</span>
          </a>

          <a routerLink="/garage/revenues" routerLinkActive="active" class="sidebar-item">
            <span class="item-icon">💰</span>
            <span class="item-text">Revenus &amp; Commissions</span>
          </a>
        </nav>

        <!-- Single Return Button -->
        <div class="sidebar-footer">
          <a routerLink="/client/home" class="btn btn-outline btn-return-client">
            ← Retour Espace Conducteur
          </a>
        </div>
      </aside>

      <!-- Main Garage Content Wrapper -->
      <div class="garage-main">
        <header class="garage-topbar">
          <div class="topbar-left">
            <div class="topbar-title-tag">ESPACE GESTION PRESTATAIRE</div>
            <div class="topbar-garage-selector">
              <span class="garage-label">Atelier actif :</span>
              <select
                class="form-select garage-select"
                [ngModel]="selectedProviderId()"
                (ngModelChange)="onProviderChange($event)"
                aria-label="Atelier actif"
              >
                <option *ngFor="let g of userContext.garages" [ngValue]="g.id">
                  {{ g.name }}
                </option>
              </select>
            </div>
          </div>

          <div class="topbar-right">
            <div class="session-badge">
              <span class="user-role-tag">CHEF D'ATELIER</span>
              <span class="user-name">{{ userContext.getGarageName(selectedProviderId()) }}</span>
            </div>
          </div>
        </header>

        <main class="garage-page-content">
          <router-outlet></router-outlet>
        </main>
      </div>
    </div>
  `,
  styles: [`
    .garage-shell {
      display: flex;
      min-height: 100vh;
      background: var(--bg-canvas);
    }
    .garage-sidebar {
      width: 272px;
      background: #18181B;
      color: #F4F4F5;
      display: flex;
      flex-direction: column;
      flex-shrink: 0;
      border-right: 1px solid #27272A;
    }
    .sidebar-header {
      padding: 24px 20px;
      display: flex;
      align-items: center;
      border-bottom: 1px solid #27272A;
    }
    .sidebar-logo {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .logo-box {
      width: 34px;
      height: 34px;
      background: var(--crimson-red);
      color: #FFFFFF;
      font-weight: 800;
      font-size: 16px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 6px;
    }
    .brand-title {
      font-family: var(--font-heading);
      font-weight: 800;
      font-size: 15px;
      letter-spacing: -0.01em;
      color: #FFFFFF;
      line-height: 1.1;
    }
    .brand-subtitle {
      font-size: 9px;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: #A1A1AA;
      font-family: var(--font-mono);
    }
    .sidebar-menu {
      flex: 1;
      padding: 16px 12px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .menu-group-label {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: #71717A;
      padding: 10px 12px 6px;
      font-family: var(--font-mono);
    }
    .sidebar-item {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 12px;
      border-radius: 6px;
      color: #D4D4D8;
      text-decoration: none;
      font-size: 13px;
      font-weight: 600;
      transition: all 0.15s;
    }
    .sidebar-item:hover {
      background: #27272A;
      color: #FFFFFF;
    }
    .sidebar-item.active {
      background: var(--crimson-red);
      color: #FFFFFF;
    }
    .item-icon {
      font-size: 16px;
    }
    .item-text {
      flex: 1;
    }
    .sidebar-footer {
      padding: 16px;
      border-top: 1px solid #27272A;
      background: #09090B;
    }
    .btn-return-client {
      width: 100%;
      border-color: #3F3F46;
      color: #E4E4E7;
      font-size: 12px;
      padding: 10px 12px;
    }
    .btn-return-client:hover {
      background: #27272A;
      color: #FFFFFF;
    }

    .garage-main {
      flex: 1;
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    .garage-topbar {
      height: 64px;
      background: #FFFFFF;
      border-bottom: 1px solid var(--border-hairline);
      padding: 0 32px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
    }
    .topbar-left {
      display: flex;
      align-items: center;
      gap: 16px;
    }
    .topbar-title-tag {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: var(--crimson-red);
      font-family: var(--font-mono);
    }
    .topbar-garage-selector {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .garage-label {
      font-size: 12px;
      color: var(--text-muted);
    }
    .garage-select {
      font-size: 12px;
      padding: 6px 10px;
    }
    .topbar-right {
      display: flex;
      align-items: center;
      gap: 16px;
    }
    .session-badge {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
    }
    .user-role-tag {
      font-size: 9px;
      font-weight: 700;
      color: var(--crimson-red);
      font-family: var(--font-mono);
    }
    .user-name {
      font-size: 13px;
      font-weight: 700;
      color: var(--text-main);
    }
    .garage-page-content {
      flex: 1;
      padding: 32px;
      overflow-y: auto;
    }
  `]
})
export class GarageShellComponent implements OnInit {
  readonly userContext = inject(UserContextService);
  private readonly state = inject(AppStateService);

  selectedProviderId = signal<number>(this.userContext.selectedProviderId);

  ngOnInit(): void {
    this.userContext.selectedProviderId$.subscribe(id => {
      this.selectedProviderId.set(id);
    });
  }

  onProviderChange(providerId: number): void {
    const numericId = Number(providerId);
    this.userContext.setProviderId(numericId);
    this.state.setProvider(numericId);
    this.state.showInfo('Atelier sélectionné', this.userContext.getGarageName(numericId));
  }
}
