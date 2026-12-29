import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  ITEM_CONDITION_LABELS,
  LISTING_CATEGORY_LABELS,
  Listing,
} from '../../../../core/models/listing.model';
import { StatusBadgeComponent } from '../../../../shared/components/status-badge/status-badge.component';

@Component({
  selector: 'app-listing-card',
  standalone: true,
  imports: [DecimalPipe, RouterLink, StatusBadgeComponent],
  templateUrl: './listing-card.component.html',
  styleUrl: './listing-card.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ListingCardComponent {
  readonly listing = input.required<Listing>();
  readonly isFavorite = input(false);
  readonly inCart = input(false);
  readonly viewMode = input<'grid' | 'list'>('grid');

  readonly toggleFavorite = output<number>();
  readonly quickView = output<Listing>();
  readonly addToCart = output<Listing>();

  readonly categoryLabel = computed(() => LISTING_CATEGORY_LABELS[this.listing().category]);
  readonly conditionLabel = computed(() => ITEM_CONDITION_LABELS[this.listing().condition]);

  readonly stockPercent = computed(() => {
    const qty = this.listing().quantity ?? 1;
    return Math.min(100, Math.max(15, qty * 20));
  });

  onFav(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.toggleFavorite.emit(this.listing().id);
  }

  onQuickView(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.quickView.emit(this.listing());
  }

  onAddCart(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.addToCart.emit(this.listing());
  }
}
