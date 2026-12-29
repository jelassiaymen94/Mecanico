import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

/**
 * Country / governorate reference data.
 * <p>
 * Country names, ISO codes and phone prefixes follow <a href="https://restcountries.com">RestCountries</a>.
 * Tunisian governorates (wilayat) come from the Mecanico Users service.
 */
export interface Governorate {
  name: string;
  capital: string;
  isoCode: string;
}

export interface CountryInfo {
  name: string;
  code: string;
  code3: string;
  phonePrefix: string;
  currency: string;
  region: string;
  governorates: Governorate[];
}

export interface CountrySummary {
  name: { common: string };
  cca2: string;
  cca3: string;
  idd: { root: string; suffixes: string[] };
}

@Injectable({ providedIn: 'root' })
export class CountryService {
  private readonly base = `${environment.apiBaseUrl}/countries`;
  private readonly restCountries = 'https://restcountries.com/v3.1';

  constructor(private readonly http: HttpClient) {}

  /** Full Tunisia reference (name, codes, +216 prefix, TND, 24 governorates). */
  getTunisia(): Observable<CountryInfo> {
    return this.http.get<CountryInfo>(`${this.base}/tunisia`);
  }

  /** List of the 24 Tunisian governorates. */
  getTunisianGovernorates(): Observable<Governorate[]> {
    return this.http.get<Governorate[]>(`${this.base}/tunisia/governorates`);
  }

  /** Search countries via RestCountries (free, no key). Falls back to an empty list on error. */
  searchCountries(query: string): Observable<CountrySummary[]> {
    if (!query?.trim()) {
      return of([]);
    }
    return this.http
      .get<CountrySummary[]>(`${this.restCountries}/name/${encodeURIComponent(query.trim())}?fields=name,cca2,cca3,idd`)
      .pipe(catchError(() => of([])));
  }
}
