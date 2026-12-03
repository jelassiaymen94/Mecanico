import { DecimalPipe } from '@angular/common';
import {
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import {
  ITEM_CONDITION_LABELS,
  LISTING_CATEGORY_LABELS,
  LISTING_CATEGORY_OPTIONS,
  LISTING_STATUS_LABELS,
  Listing,
  ListingCategory,
  ListingStatus,
} from '../../../../core/models/listing.model';
import { ListingService } from '../../../../core/services/listing.service';
import { apiErrorMessage } from '../../../../core/utils/http-error';
import { StatusBadgeComponent } from '../../../../shared/components/status-badge/status-badge.component';
import { ListingCardComponent } from '../../components/listing-card/listing-card.component';

interface CartItem {
  listing: Listing;
  quantity: number;
}

@Component({
  selector: 'app-marketplace-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, DecimalPipe, ListingCardComponent, StatusBadgeComponent],
  templateUrl: './marketplace-page.component.html',
  styleUrl: './marketplace-page.component.css',
})
export class MarketplacePageComponent implements OnInit {
  private readonly listingService = inject(ListingService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);

  readonly categoryOptions = LISTING_CATEGORY_OPTIONS;
  readonly statusOptions = Object.entries(LISTING_STATUS_LABELS) as [ListingStatus, string][];
  readonly categoryLabels = LISTING_CATEGORY_LABELS;
  readonly conditionLabels = ITEM_CONDITION_LABELS;

  readonly listings = signal<Listing[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly page = signal(0);
  readonly totalPages = signal(0);
  readonly totalElements = signal(0);

  readonly viewMode = signal<'grid' | 'list'>('grid');
  readonly sortBy = signal<'recent' | 'priceAsc' | 'priceDesc'>('recent');
  readonly onlyFavorites = signal(false);
  readonly onlyNew = signal(false);
  readonly maxPrice250 = signal(false);

  readonly favorites = signal<number[]>(this.readFavorites());
  readonly cart = signal<CartItem[]>([]);
  readonly cartOpen = signal(false);
  readonly quickViewListing = signal<Listing | null>(null);

  readonly filters = this.formBuilder.nonNullable.group({
    q: [''],
    category: ['' as ListingCategory | ''],
    city: [''],
    status: ['' as ListingStatus | ''],
  });

  readonly displayedListings = computed(() => {
    let items = [...this.listings()];
    if (this.onlyFavorites()) {
      const favs = new Set(this.favorites());
      items = items.filter((item) => favs.has(item.id));
    }
    if (this.onlyNew()) {
      items = items.filter((item) => item.condition === 'NEW');
    }
    if (this.maxPrice250()) {
      items = items.filter((item) => item.price <= 250);
    }

    const sort = this.sortBy();
    if (sort === 'priceAsc') {
      items.sort((a, b) => a.price - b.price);
    } else if (sort === 'priceDesc') {
      items.sort((a, b) => b.price - a.price);
    }
    return items;
  });

  readonly cartCount = computed(() =>
    this.cart().reduce((sum, item) => sum + item.quantity, 0),
  );

  readonly cartTotal = computed(() =>
    this.cart().reduce((sum, item) => sum + item.listing.price * item.quantity, 0),
  );

  ngOnInit(): void {
    const qp = this.route.snapshot.queryParamMap;
    const initialQ = qp.get('q') ?? '';
    const initialCat = (qp.get('category') as ListingCategory | '') ?? '';
    if (initialQ || initialCat) {
      this.filters.patchValue({ q: initialQ, category: initialCat }, { emitEvent: false });
    }

    this.loadListings(0);

    this.filters.valueChanges
      .pipe(
        debounceTime(260),
        distinctUntilChanged((prev, curr) => JSON.stringify(prev) === JSON.stringify(curr)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.loadListings(0));
  }

  loadListings(page: number): void {
    this.loading.set(true);
    this.error.set(null);

    const filters = this.filters.getRawValue();

    this.listingService
      .getListings({
        q: filters.q || undefined,
        category: filters.category || undefined,
        city: filters.city || undefined,
        status: filters.status || undefined,
        page,
        size: 12,
      })
      .subscribe({
        next: (response) => {
          this.listings.set(response.content);
          this.page.set(response.page);
          this.totalPages.set(response.totalPages);
          this.totalElements.set(response.totalElements);
          this.loading.set(false);
        },
        error: (error) => {
          this.error.set(apiErrorMessage(error, 'Impossible de charger les annonces.'));
          this.loading.set(false);
        },
      });
  }

  selectCategory(cat: ListingCategory | ''): void {
    this.filters.patchValue({ category: cat });
  }

  toggleVerifiedQuick(): void {
    const current = this.filters.getRawValue().status;
    this.filters.patchValue({ status: current === 'VERIFIED' ? '' : 'VERIFIED' });
  }

  resetFilters(): void {
    this.onlyFavorites.set(false);
    this.onlyNew.set(false);
    this.maxPrice250.set(false);
    this.sortBy.set('recent');
    this.filters.reset({
      q: '',
      category: '',
      city: '',
      status: '',
    });
  }

  isFavorite(id: number): boolean {
    return this.favorites().includes(id);
  }

  toggleFavorite(id: number): void {
    const next = this.isFavorite(id)
      ? this.favorites().filter((item) => item !== id)
      : [...this.favorites(), id];
    this.favorites.set(next);
    try {
      localStorage.setItem('mecanico.marketplace.favs', JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }

  isInCart(id: number): boolean {
    return this.cart().some((item) => item.listing.id === id);
  }

  addToCart(listing: Listing): void {
    const existing = this.cart().find((item) => item.listing.id === listing.id);
    if (existing) {
      this.cart.update((list) =>
        list.map((item) =>
          item.listing.id === listing.id
            ? { ...item, quantity: Math.min(listing.quantity, item.quantity + 1) }
            : item,
        ),
      );
    } else {
      this.cart.update((list) => [...list, { listing, quantity: 1 }]);
    }
  }

  updateCartQty(id: number, delta: number): void {
    this.cart.update((list) =>
      list
        .map((item) =>
          item.listing.id === id
            ? { ...item, quantity: Math.min(item.listing.quantity, item.quantity + delta) }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  }

  removeFromCart(id: number): void {
    this.cart.update((list) => list.filter((item) => item.listing.id !== id));
  }

  openQuickView(listing: Listing): void {
    this.quickViewListing.set(listing);
  }

  previousPage(): void {
    if (this.page() > 0) {
      this.loadListings(this.page() - 1);
    }
  }

  nextPage(): void {
    if (this.page() + 1 < this.totalPages()) {
      this.loadListings(this.page() + 1);
    }
  }

  private readFavorites(): number[] {
    try {
      const raw = localStorage.getItem('mecanico.marketplace.favs');
      return raw ? (JSON.parse(raw) as number[]) : [];
    } catch {
      return [];
    }
  }
}
