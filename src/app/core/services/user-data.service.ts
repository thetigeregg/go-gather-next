import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, Subject, switchMap, tap } from 'rxjs';
import { ExportBundle, PokedexType, PresetQuery, ProgressEntry } from '@go-gather/shared';
import { environment } from '../../../environments/environment';
import { StorageService } from './storage.service';

/** 'all' shows both; 'shiny'/'non-shiny' show only that half — lets shiny
 * and non-shiny be tracked as fully separate lists within each pokedex
 * (regular/mega/max), rather than shiny being a show/hide layered on top. */
export type ShinyFilter = 'all' | 'shiny' | 'non-shiny';

/** All 9 named Pokemon GO regions searchable in-game (`kanto`, `johto`, ...,
 * `paldea`) — matches the real search bar's "region" keyword exactly: per
 * the game's own docs, typing a region name returns every Pokemon whose
 * ORIGIN generation is that region, OR whose alternate FORM is that region
 * ("Regional forms can be found by either typing their original form's or
 * regional form's region."). This catalog's data source folds Hisui-origin
 * species (Wyrdeer, Sneasler, ...) into generation 9/Paldea rather than a
 * distinct generation, so there is no separate "Hisui origin" bucket to
 * offer — Hisui only ever appears here as an alternate-form region, exactly
 * like in-game. */
export type UnifiedRegion =
  | 'kanto'
  | 'johto'
  | 'hoenn'
  | 'sinnoh'
  | 'unova'
  | 'kalos'
  | 'alola'
  | 'galar'
  | 'hisui'
  | 'paldea';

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

/** 'all' shows every region; a specific `UnifiedRegion` shows any entry
 * whose ORIGIN generation maps to that region OR whose alternate FORM
 * (`CatalogEntry.region`) is that region — exactly matching how typing a
 * region name into the real in-game search bar behaves. Independent of the
 * `showRegional` toggle, which is a simpler show/hide-all-regional-forms
 * switch — picking a specific region here implies regional forms are being
 * shown regardless. */
export type RegionFilter = 'all' | UnifiedRegion;

export interface UserSettings {
  pokedexType: PokedexType;
  shinyFilter: ShinyFilter;
  regionFilter: RegionFilter;
  showRegional: boolean;
  showAlternate: boolean;
  showGender: boolean;
  showCostume: boolean;
  /** When true, entries already marked caught are hidden from the list. */
  showUncaughtOnly: boolean;
  /** Case-insensitive regex patterns; any entry whose name matches one is hidden. */
  excludedNamePatterns: string[];
  /** National dex numbers to hide entirely — e.g. species pokemon-go-api
   * lists but Niantic hasn't actually released in-game yet. */
  excludedDexNumbers: number[];
  /** National dex numbers whose shiny entries are hidden — e.g. a species is
   * released but its shiny form isn't out yet. */
  excludedShinyDexNumbers: number[];
  /** Case-insensitive regex patterns; only the SHINY entry of any matching
   * form is hidden (non-shiny stays visible) — e.g. a specific costume's
   * shiny variant hasn't been released, unlike the rest of that species. */
  excludedShinyNamePatterns: string[];
  /** Custom tags the user has assigned to Pokemon in-game — kept here as a
   * reference list (not tied to any catalog entry) so search strings can be
   * built for them the same way nicknames are searched in-game. */
  userTags: string[];
  /** User-defined, reusable named search-query presets (Preset Queries). */
  presetQueries: PresetQuery[];
}

const DEFAULT_SETTINGS: UserSettings = {
  pokedexType: 'regular',
  shinyFilter: 'all',
  regionFilter: 'all',
  showRegional: true,
  showAlternate: true,
  showGender: true,
  showCostume: true,
  showUncaughtOnly: false,
  excludedNamePatterns: ['\\(Copy \\d{4}\\)'],
  excludedDexNumbers: [],
  excludedShinyDexNumbers: [],
  excludedShinyNamePatterns: [],
  userTags: [],
  presetQueries: [],
};

@Injectable({
  providedIn: 'root',
})
export class UserDataService {
  private entryStates = new Map<string, boolean>();
  private userSettings: UserSettings = DEFAULT_SETTINGS;
  private _userSettingsChange$ = new Subject<UserSettings>();
  private _progressChange$ = new Subject<void>();

  constructor(
    private http: HttpClient,
    private storageService: StorageService
  ) {
    this.userSettings = { ...DEFAULT_SETTINGS, ...this.storageService.getSettings() };
  }

  loadProgress(): Observable<ProgressEntry[]> {
    return this.http.get<ProgressEntry[]>(`${environment.apiBaseUrl}/api/progress`).pipe(
      tap(progress => {
        this.entryStates = new Map(progress.map(p => [p.catalogEntryId, p.caught]));
      })
    );
  }

  updateUserSettings(modifiedSettings: Partial<UserSettings>, emitChange = true): void {
    this.userSettings = { ...this.userSettings, ...modifiedSettings };
    this.storageService.setSettings(this.userSettings);

    if (emitChange) {
      this._userSettingsChange$.next(this.userSettings);
    }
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
   * filter, form-visibility toggles) are left untouched. */
  importBundle(bundle: ExportBundle): Observable<ProgressEntry[]> {
    this.updateUserSettings({
      excludedNamePatterns: bundle.excludedNamePatterns,
      excludedDexNumbers: bundle.excludedDexNumbers,
      excludedShinyDexNumbers: bundle.excludedShinyDexNumbers,
      excludedShinyNamePatterns: bundle.excludedShinyNamePatterns,
      userTags: bundle.userTags,
      presetQueries: bundle.presetQueries,
    });

    return this.http
      .put(`${environment.apiBaseUrl}/api/progress`, bundle.progress)
      .pipe(switchMap(() => this.loadProgress()));
  }

  getItemState(catalogEntryId: string): boolean {
    return this.entryStates.get(catalogEntryId) ?? false;
  }

  getAllEntryStates(): Map<string, boolean> {
    return new Map(this.entryStates);
  }
}
