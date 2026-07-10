import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, shareReplay, tap } from 'rxjs';
import { CatalogEntry } from '@go-gather/shared';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class PokeDataService {
  private _catalog: readonly CatalogEntry[] = [];

  constructor(private http: HttpClient) {}

  get catalog(): readonly CatalogEntry[] {
    return this._catalog;
  }

  loadCatalog(): Observable<readonly CatalogEntry[]> {
    return this.http.get<CatalogEntry[]>(`${environment.apiBaseUrl}/api/catalog`).pipe(
      tap(catalog => (this._catalog = catalog.map(entry => this.resolveImgUrl(entry)))),
      shareReplay(1)
    );
  }

  private resolveImgUrl(entry: CatalogEntry): CatalogEntry {
    return entry.imgUrl?.startsWith('/')
      ? { ...entry, imgUrl: `${environment.apiBaseUrl}${entry.imgUrl}` }
      : entry;
  }
}
