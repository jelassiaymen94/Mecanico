import { Component, input } from '@angular/core';

/** Read-only star display used by every review card. */
@Component({
  selector: 'app-star-display',
  standalone: true,
  template: `
    <span class="rv-stars" [attr.aria-label]="stars() + ' étoiles sur 5'">
      @for (star of maxStars; track star) {
        <i
          class="bi"
          [class.bi-star-fill]="star <= rounded()"
          [class.bi-star]="star > rounded()"
        ></i>
      }
    </span>
  `,
})
export class StarDisplayComponent {
  readonly stars = input<number>(0);
  readonly maxStars = [1, 2, 3, 4, 5];

  rounded(): number {
    return Math.round(this.stars());
  }
}
