import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, shareReplay, tap } from 'rxjs';
import { ImplicitlyExcludedSearchTerm } from '@go-gather/shared';
import { environment } from '../../../environments/environment';

interface SearchConfigResponse {
  implicitlyExcludedSearchTerms: ImplicitlyExcludedSearchTerm[];
  costumeGenderEnabled: boolean;
}

/**
 * Fetches server/src/sync-overrides.json's search-related config
 * (`implicitlyExcludedSearchTerms`, `costumeGenderEnabled`) via the API
 * rather than baking it into the build — this is server-owned, hand-edited
 * config (see sync-overrides.json's `_readme`), so it's loaded fresh from
 * the running server on every app startup rather than being bundled at
 * build time. Defaults here match sync-overrides.json's own defaults so a
 * component that reads a getter before `loadConfig()` resolves (shouldn't
 * happen in practice — app.component.ts forkJoins it with the catalog load
 * before any consumer renders) doesn't see an inverted value.
 */
@Injectable({
  providedIn: 'root',
})
export class SearchConfigService {
  private _implicitlyExcludedSearchTerms: readonly ImplicitlyExcludedSearchTerm[] = [];
  private _costumeGenderEnabled = true;

  constructor(private http: HttpClient) {}

  get implicitlyExcludedSearchTerms(): readonly ImplicitlyExcludedSearchTerm[] {
    return this._implicitlyExcludedSearchTerms;
  }

  /** Whether the Costume Dex treats gendered costume pairs as two entries —
   * gates both the main grid (a female costume card is hidden, same as the
   * `showGender` toggle but scoped to just the `costume` pokedexType) and
   * the Search Strings dialog's Male/Female breakdown. See filter.service.ts
   * and search-strings-dialog.component.ts. */
  get costumeGenderEnabled(): boolean {
    return this._costumeGenderEnabled;
  }

  loadConfig(): Observable<SearchConfigResponse> {
    return this.http.get<SearchConfigResponse>(`${environment.apiBaseUrl}/api/search-config`).pipe(
      tap(config => {
        this._implicitlyExcludedSearchTerms = config.implicitlyExcludedSearchTerms;
        this._costumeGenderEnabled = config.costumeGenderEnabled;
      }),
      shareReplay(1)
    );
  }
}
