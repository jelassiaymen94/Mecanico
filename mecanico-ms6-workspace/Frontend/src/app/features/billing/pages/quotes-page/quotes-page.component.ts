import { Component } from '@angular/core';
import { QuoteEstimatorComponent } from '../quote-estimator/quote-estimator.component';

@Component({
  selector: 'app-quotes-page',
  standalone: true,
  imports: [QuoteEstimatorComponent],
  template: `<app-quote-estimator></app-quote-estimator>`
})
export class QuotesPageComponent {}
