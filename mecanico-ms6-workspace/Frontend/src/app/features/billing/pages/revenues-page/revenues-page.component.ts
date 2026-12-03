import { Component } from '@angular/core';
import { ProviderRevenueComponent } from '../provider-revenue/provider-revenue.component';

@Component({
  selector: 'app-revenues-page',
  standalone: true,
  imports: [ProviderRevenueComponent],
  template: `<app-provider-revenue></app-provider-revenue>`
})
export class RevenuesPageComponent {}
