import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AppStateService } from '../../../core/services/state.service';

@Component({
  selector: 'app-toast',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="toast-container" *ngIf="state.toasts().length > 0">
      <div
        *ngFor="let toast of state.toasts()"
        class="toast-item"
        [ngClass]="'toast-' + toast.type"
      >
        <div class="toast-indicator"></div>
        <div class="toast-content">
          <div class="toast-title">{{ toast.title }}</div>
          <div class="toast-msg">{{ toast.message }}</div>
        </div>
        <button class="toast-close" (click)="state.removeToast(toast.id)">✕</button>
      </div>
    </div>
  `,
  styles: [`
    .toast-container {
      position: fixed;
      top: 24px;
      right: 24px;
      z-index: 9999;
      display: flex;
      flex-direction: column;
      gap: 12px;
      max-width: 420px;
      width: calc(100% - 48px);
    }
    .toast-item {
      display: flex;
      align-items: flex-start;
      gap: 12px;
      padding: 14px 16px;
      background: #FFFFFF;
      border-radius: 8px;
      box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.05);
      border: 1px solid var(--border-hairline);
      animation: slideIn 0.2s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .toast-indicator {
      width: 4px;
      height: 28px;
      border-radius: 2px;
      flex-shrink: 0;
    }
    .toast-success .toast-indicator { background: #059669; }
    .toast-error .toast-indicator { background: #DC2626; }
    .toast-info .toast-indicator { background: #2563EB; }
    .toast-content {
      flex: 1;
    }
    .toast-title {
      font-size: 13px;
      font-weight: 700;
      color: var(--text-main);
      margin-bottom: 2px;
      font-family: var(--font-heading);
    }
    .toast-msg {
      font-size: 12px;
      color: var(--text-muted);
      line-height: 1.4;
    }
    .toast-close {
      background: none;
      border: none;
      color: var(--text-subtle);
      cursor: pointer;
      font-size: 14px;
      padding: 0 4px;
    }
    .toast-close:hover {
      color: var(--text-main);
    }
    @keyframes slideIn {
      from { transform: translateX(100%); opacity: 0; }
      to { transform: translateX(0); opacity: 1; }
    }
  `]
})
export class ToastComponent {
  readonly state = inject(AppStateService);
}
