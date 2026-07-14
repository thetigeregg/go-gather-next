import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { forkJoin, Observable, Subject, switchMap, tap } from 'rxjs';
import {
  DEFAULT_SETTINGS,
  ExportBundle,
  ProgressEntry,
  UnifiedRegion,
  UserSettings,
} from '@go-gather/shared';
import { environment } from '../../../environments/environment';

/** Maps a species' origin generation (1-9) to its region, mirroring the
 * mainline-game generation/region pairing. Generation 8 is Galar (Sword/
 * Shield); Hisui has no origin-generation bucket in this data (see
 * `UnifiedRegion` above), so it's absent from this map by design — it can
 * only be reached via `CatalogEntry.region`, never `generation`. */
export const REGION_BY_GENERATION: Record<number, UnifiedRegion> = {
  1: 'kanto',
  2: 'johto',
  3: 'hoenn',
  4: 'sinnoh',
  5: 'unova',
  6: 'kalos',
  7: 'alola',
  8: 'galar',
  9: 'paldea',
};

@Injectable({
  providedIn: 'root',
})
export class UserDataService {
  private entryStates = new Map<string, boolean>();
  private userSettings: UserSettings = DEFAULT_SETTINGS;
  private _userSettingsChange$ = new Subject<UserSettings>();
  private _progressChange$ = new Subject<void>();

  constructor(private http: HttpClient) {}

  loadProgress(): Observable<ProgressEntry[]> {
    return this.http.get<ProgressEntry[]>(`${environment.apiBaseUrl}/api/progress`).pipe(
      tap(progress => {
        this.entryStates = new Map(progress.map(p => [p.catalogEntryId, p.caught]));
      })
    );
  }

  /** Hydrates `userSettings` from the server. Awaited by an `APP_INITIALIZER`
   * in `app.config.ts` before the component tree even constructs — several
   * components (side-menu, preset-query-editor) read `getUserSettings()`
   * synchronously in their own constructors, so this must resolve before
   * Angular bootstraps, not just before `AppComponent.ngOnInit()`'s own
   * catalog/progress/config `forkJoin`. */
  loadSettings(): Observable<UserSettings> {
    return this.http
      .get<UserSettings>(`${environment.apiBaseUrl}/api/settings`)
      .pipe(tap(settings => (this.userSettings = settings)));
  }

  updateUserSettings(modifiedSettings: Partial<UserSettings>, emitChange = true): void {
    this.userSettings = { ...this.userSettings, ...modifiedSettings };

    if (emitChange) {
      this._userSettingsChange$.next(this.userSettings);
    }

    this.http.put(`${environment.apiBaseUrl}/api/settings`, modifiedSettings).subscribe({
      error: err => {
        console.error('Failed to save settings', err);
      },
    });
  }

  listenForUserSettingsChanges(): Observable<UserSettings> {
    return this._userSettingsChange$.asObservable();
  }

  getUserSettings(): UserSettings {
    return this.userSettings;
  }

  setEntryState(catalogEntryId: string, caught: boolean): void {
    this.entryStates.set(catalogEntryId, caught);
    this._progressChange$.next();

    this.http
      .put(`${environment.apiBaseUrl}/api/progress/${catalogEntryId}`, { caught })
      .subscribe({
        error: err => {
          console.error(`Failed to save progress for ${catalogEntryId}`, err);
        },
      });
  }

  listenForProgressChanges(): Observable<void> {
    return this._progressChange$.asObservable();
  }

  toggleEntryState(catalogEntryId: string): void {
    const currentState = this.entryStates.get(catalogEntryId);
    this.setEntryState(catalogEntryId, !currentState);
  }

  exportBundle(): ExportBundle {
    const progress: ProgressEntry[] = Array.from(this.entryStates.entries()).map(
      ([catalogEntryId, caught]) => ({
        catalogEntryId,
        caught,
        updatedAt: new Date().toISOString(),
      })
    );

    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      progress,
      excludedNamePatterns: this.userSettings.excludedNamePatterns,
      excludedDexNumbers: this.userSettings.excludedDexNumbers,
      excludedShinyDexNumbers: this.userSettings.excludedShinyDexNumbers,
      excludedShinyNamePatterns: this.userSettings.excludedShinyNamePatterns,
      userTags: this.userSettings.userTags,
      presetQueries: this.userSettings.presetQueries,
    };
  }

  /** Replaces progress and excluded patterns with the given bundle's contents,
   * reloading local state to match. Other settings (pokedex type, shiny
   * filter, form-visibility toggles) are left untouched. Applies the local
   * optimistic merge directly (not via `updateUserSettings`) so the settings
   * PUT below can be combined with the progress PUT in one `forkJoin`,
   * rather than firing a redundant duplicate settings request. */
  importBundle(bundle: ExportBundle): Observable<ProgressEntry[]> {
    const settingsPartial: Partial<UserSettings> = {
      excludedNamePatterns: bundle.excludedNamePatterns,
      excludedDexNumbers: bundle.excludedDexNumbers,
      excludedShinyDexNumbers: bundle.excludedShinyDexNumbers,
      excludedShinyNamePatterns: bundle.excludedShinyNamePatterns,
      userTags: bundle.userTags,
      presetQueries: bundle.presetQueries,
    };

    this.userSettings = { ...this.userSettings, ...settingsPartial };
    this._userSettingsChange$.next(this.userSettings);

    return forkJoin([
      this.http.put(`${environment.apiBaseUrl}/api/settings`, settingsPartial),
      this.http.put(`${environment.apiBaseUrl}/api/progress`, bundle.progress),
    ]).pipe(switchMap(() => this.loadProgress()));
  }

  getItemState(catalogEntryId: string): boolean {
    return this.entryStates.get(catalogEntryId) ?? false;
  }

  getAllEntryStates(): Map<string, boolean> {
    return new Map(this.entryStates);
  }
}
