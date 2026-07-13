import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, shareReplay, tap } from 'rxjs';
import { ImplicitlyExcludedSearchTerm } from '@go-gather/shared';
import { environment } from '../../../environments/environment';

interface SearchConfigResponse {
  implicitlyExcludedSearchTerms: ImplicitlyExcludedSearchTerm[];
}

/**
 * Fetches server/src/sync-overrides.json's `implicitlyExcludedSearchTerms`
 * list via the API rather than baking it into the build — this is
 * server-owned, hand-edited config (see sync-overrides.json's `_readme`),
 * so it's loaded fresh from the running server on every app startup rather
 * than being bundled at build time.
 */
@Injectable({
  providedIn: 'root',
})
export class SearchConfigService {
  private _implicitlyExcludedSearchTerms: readonly ImplicitlyExcludedSearchTerm[] = [];

  constructor(private http: HttpClient) {}

  get implicitlyExcludedSearchTerms(): readonly ImplicitlyExcludedSearchTerm[] {
    return this._implicitlyExcludedSearchTerms;
  }

  loadConfig(): Observable<SearchConfigResponse> {
    return this.http.get<SearchConfigResponse>(`${environment.apiBaseUrl}/api/search-config`).pipe(
      tap(config => (this._implicitlyExcludedSearchTerms = config.implicitlyExcludedSearchTerms)),
      shareReplay(1)
    );
  }
}
