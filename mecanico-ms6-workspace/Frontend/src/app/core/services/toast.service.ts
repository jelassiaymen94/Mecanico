import { Injectable, inject } from '@angular/core';
import { AppStateService } from './state.service';

@Injectable({
  providedIn: 'root'
})
export class ToastService {
  private readonly state = inject(AppStateService);

  success(title: string, message: string = ''): void {
    this.state.showSuccess(title, message);
  }

  error(title: string, message: string = ''): void {
    this.state.showError(title, message);
  }

  info(title: string, message: string = ''): void {
    this.state.showInfo(title, message);
  }
}
