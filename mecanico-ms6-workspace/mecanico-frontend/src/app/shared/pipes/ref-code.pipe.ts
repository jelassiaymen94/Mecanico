import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'refCode',
  standalone: true,
  pure: true
})
export class RefCodePipe implements PipeTransform {
  transform(id: number | null | undefined, prefix: string = 'FAC'): string {
    if (id === null || id === undefined || isNaN(Number(id))) {
      return `${prefix}-2026-000`;
    }
    const padded = String(Math.trunc(Number(id))).padStart(3, '0');
    return `${prefix}-2026-${padded}`;
  }
}
