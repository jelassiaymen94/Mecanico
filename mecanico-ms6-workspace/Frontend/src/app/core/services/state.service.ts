import { Injectable, signal } from '@angular/core';
import { ToastMessage } from '../models/billing.models';

@Injectable({
  providedIn: 'root'
})
export class AppStateService {
  readonly activeRole = signal<'CLIENT' | 'PROVIDER'>('CLIENT');
  readonly currentUserId = signal<number>(1); // Ahmed Ben Salem
  readonly currentProviderId = signal<number>(101); // Garage Express Tunis
  readonly toasts = signal<ToastMessage[]>([]);

  setRole(role: 'CLIENT' | 'PROVIDER'): void {
    this.activeRole.set(role);
  }

  setClient(userId: number): void {
    this.currentUserId.set(userId);
  }

  setProvider(providerId: number): void {
    this.currentProviderId.set(providerId);
  }

  showSuccess(title: string, message: string): void {
    this.addToast('success', title, message);
  }

  showError(title: string, message: string): void {
    this.addToast('error', title, message);
  }

  showInfo(title: string, message: string): void {
    this.addToast('info', title, message);
  }

  private addToast(type: 'success' | 'error' | 'info', title: string, message: string): void {
    const id = Math.random().toString(36).substring(2, 9);
    const toast: ToastMessage = { id, type, title, message };
    this.toasts.update(current => [...current, toast]);

    setTimeout(() => {
      this.removeToast(id);
    }, 4500);
  }

  removeToast(id: string): void {
    this.toasts.update(current => current.filter(t => t.id !== id));
  }
}
