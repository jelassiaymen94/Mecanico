import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AppStateService } from '../../core/services/state.service';

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive, FormsModule],
  template: `
    <div class="admin-shell">
      
      <!-- SIDEBAR -->
      <aside class="admin-sidebar">
        
        <!-- Sidebar Brand -->
        <div class="sidebar-header">
          <div class="sidebar-logo">
            <span class="logo-box">M</span>
            <div>
              <div class="brand-title">MECANICO</div>
              <div class="brand-subtitle">BACK-OFFICE ATELIER</div>
            </div>
          </div>
          <span class="ms-version-badge">MS6 • S5</span>
        </div>

        <!-- Sidebar Navigation Menu -->
        <nav class="sidebar-menu">
          <div class="menu-group-label">GESTION OPÉRATIONNELLE</div>
          
          <a routerLink="/admin/dashboard" routerLinkActive="active" class="sidebar-item">
            <span class="item-icon">📊</span>
            <span class="item-text">Tableau de Bord</span>
          </a>

          <a routerLink="/admin/invoices" routerLinkActive="active" class="sidebar-item">
            <span class="item-icon">📄</span>
            <span class="item-text">Toutes les Factures</span>
            <span class="item-badge">Direct</span>
          </a>

          <a routerLink="/admin/quotes" routerLinkActive="active" class="sidebar-item">
            <span class="item-icon">⚡</span>
            <span class="item-text">Devis Atelier Émis</span>
          </a>

          <a routerLink="/billing/revenue" routerLinkActive="active" class="sidebar-item">
            <span class="item-icon">💰</span>
            <span class="item-text">Revenus & Commissions 10%</span>
          </a>

          <div class="menu-group-label mt-4">PARAMÈTRES & SYSTÈME</div>

          <a routerLink="/billing/quotes" class="sidebar-item">
            <span class="item-icon">🛡️</span>
            <span class="item-text">Simulateur & Pass</span>
          </a>

          <a href="http://localhost:8086/swagger-ui.html" target="_blank" class="sidebar-item external">
            <span class="item-icon">📖</span>
            <span class="item-text">Swagger UI (8086) ↗</span>
          </a>

          <a href="http://localhost:8086/h2-console" target="_blank" class="sidebar-item external">
            <span class="item-icon">🗄️</span>
            <span class="item-text">H2 Console DB ↗</span>
          </a>

          <a href="http://localhost:8761" target="_blank" class="sidebar-item external">
            <span class="item-icon">🌐</span>
            <span class="item-text">Eureka Registry (8761) ↗</span>
          </a>
        </nav>

        <!-- Microservices Health Status Widget in Sidebar -->
        <div class="sidebar-footer">
          <div class="system-status-box">
            <div class="status-header">
              <span class="status-indicator-dot"></span>
              <span class="status-title">MICROSERVICES DISTRIBUÉS</span>
            </div>
            <div class="service-ping">
              <span>Eureka (8761) :</span>
              <span class="ping-ok">ONLINE</span>
            </div>
            <div class="service-ping">
              <span>Gateway (8080) :</span>
              <span class="ping-ok">ONLINE</span>
            </div>
            <div class="service-ping">
              <span>MS6 Billing (8086) :</span>
              <span class="ping-ok">ONLINE</span>
            </div>
          </div>

          <!-- Switch to Front Office Button -->
          <a routerLink="/home" class="btn btn-outline btn-return-front">
            ← Retourner au Front-Office
          </a>
        </div>

      </aside>

      <!-- MAIN CONTENT WRAPPER -->
      <div class="admin-main">
        
        <!-- Back-Office Topbar -->
        <header class="admin-topbar">
          <div class="topbar-left">
            <div class="topbar-title-tag">ESPACE GESTION PRESTATAIRE</div>
            <div class="topbar-garage-selector">
              <span class="garage-label">Garage actif :</span>
              <select
                class="form-select garage-select"
                [ngModel]="state.currentProviderId()"
                (ngModelChange)="onProviderChange($event)"
              >
                <option [ngValue]="101">Garage Express Tunis (#101 - Charguia 2)</option>
                <option [ngValue]="102">SOS Remorquage Ariana (#102 - Ariana Ville)</option>
              </select>
            </div>
          </div>

          <div class="topbar-right">
            <div class="session-badge">
              <span class="user-role-tag">CHEF D'ATELIER</span>
              <span class="user-name">Administrateur MT-41</span>
            </div>
            <a routerLink="/home" class="btn btn-outline btn-sm">
              🌐 Voir le Site Public
            </a>
          </div>
        </header>

        <!-- Dynamic Admin Content View -->
        <main class="admin-page-content">
          <router-outlet></router-outlet>
        </main>

      </div>

    </div>
  `,
  styles: [`
    .admin-shell {
      display: flex;
      min-height: 100vh;
      background: var(--bg-canvas);
    }

    /* Sidebar */
    .admin-sidebar {
      width: 280px;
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
      justify-content: space-between;
      align-items: center;
      border-bottom: 1px solid #27272A;
    }
    .sidebar-logo {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .logo-box {
      width: 32px;
      height: 32px;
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
      font-size: 14px;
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
    .ms-version-badge {
      font-size: 10px;
      font-weight: 700;
      background: #27272A;
      color: #FCD34D;
      padding: 3px 6px;
      border-radius: 4px;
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
      padding: 10px 12px 4px;
      font-family: var(--font-mono);
    }
    .mt-4 { margin-top: 16px; }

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
    .item-badge {
      font-size: 10px;
      background: #27272A;
      color: #A1A1AA;
      padding: 2px 6px;
      border-radius: 4px;
    }
    .external {
      color: #A1A1AA;
    }

    .sidebar-footer {
      padding: 16px;
      border-top: 1px solid #27272A;
      background: #09090B;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .system-status-box {
      background: #18181B;
      border: 1px solid #27272A;
      border-radius: 6px;
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .status-header {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-bottom: 2px;
    }
    .status-indicator-dot {
      width: 6px;
      height: 6px;
      background: #10B981;
      border-radius: 50%;
    }
    .status-title {
      font-size: 9px;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: #A1A1AA;
      font-family: var(--font-mono);
    }
    .service-ping {
      display: flex;
      justify-content: space-between;
      font-size: 11px;
      color: #71717A;
    }
    .ping-ok {
      color: #10B981;
      font-weight: 700;
      font-family: var(--font-mono);
    }
    .btn-return-front {
      width: 100%;
      border-color: #3F3F46;
      color: #E4E4E7;
      font-size: 12px;
      padding: 8px;
    }
    .btn-return-front:hover {
      background: #27272A;
      color: #FFFFFF;
    }

    /* Main Area */
    .admin-main {
      flex: 1;
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    .admin-topbar {
      height: 64px;
      background: #FFFFFF;
      border-bottom: 1px solid var(--border-hairline);
      padding: 0 32px;
      display: flex;
      justify-content: space-between;
      align-items: center;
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

    .admin-page-content {
      flex: 1;
      padding: 32px;
      overflow-y: auto;
    }
  `]
})
export class AdminLayoutComponent {
  readonly state = inject(AppStateService);

  onProviderChange(id: number): void {
    this.state.setProvider(id);
    this.state.showInfo('Changement d\'atelier', `L'espace Back-Office filtre désormais pour le garage #${id}.`);
  }
}
