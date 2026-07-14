import { Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { ToolbarModule } from 'primeng/toolbar';
import { forkJoin, tap } from 'rxjs';
import { ExportBundle, UserSettings } from '@go-gather/shared';
import { PokeGroupComponent } from './core/components/poke-group/poke-group.component';
import { SideMenuComponent } from './core/components/side-menu/side-menu.component';
import { PokeDataService } from './core/services/poke-data.service';
import { SearchConfigService } from './core/services/search-config.service';
import { FilterService, Generation } from './core/services/filter.service';
import { UserDataService } from './core/services/user-data.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [PokeGroupComponent, ToolbarModule, ButtonModule, SideMenuComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class AppComponent implements OnInit {
  @ViewChild('importFileInput') importFileInput?: ElementRef<HTMLInputElement>;

  title = 'go-gather';

  generationToPokemonMap: Generation[] = [];
  userSettings!: UserSettings;
  headerText = '';

  constructor(
    private pokeDataService: PokeDataService,
    private userDataService: UserDataService,
    private filterService: FilterService,
    private searchConfigService: SearchConfigService
  ) {}

  ngOnInit(): void {
    this.userSettings = this.userDataService.getUserSettings();

    forkJoin([
      this.pokeDataService.loadCatalog(),
      this.userDataService.loadProgress(),
      this.searchConfigService.loadConfig(),
    ]).subscribe(() => {
      this.generationToPokemonMap = this.filterService.groupPokemonByGeneration(
        this.userDataService.getUserSettings()
      );
      this.updateHeaderText();
    });

    this.userDataService
      .listenForUserSettingsChanges()
      .pipe(tap(newUserSettings => (this.userSettings = newUserSettings)))
      .subscribe(userSettings => {
        this.generationToPokemonMap = this.filterService.groupPokemonByGeneration(userSettings);
        this.updateHeaderText();
      });

    // Only "Uncaught Only" makes catch/uncatch actions change what's
    // visible, so re-filtering on every progress change elsewhere would be
    // wasted work — skip it unless that setting is actually in effect.
    this.userDataService.listenForProgressChanges().subscribe(() => {
      if (this.userSettings.showUncaughtOnly) {
        this.generationToPokemonMap = this.filterService.groupPokemonByGeneration(this.userSettings);
      }
      this.updateHeaderText();
    });
  }

  private updateHeaderText(): void {
    const entries = this.generationToPokemonMap.flatMap(generation =>
      generation.speciesList.flatMap(group => group.entries)
    );
    const total = entries.length;
    const caught = entries.filter(entry => this.userDataService.getItemState(entry.id)).length;

    this.headerText = `GO Gather (${caught}/${total})`;
  }

  exportBundle(): void {
    const bundle = this.userDataService.exportBundle();
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    // Includes time-of-day (not just the date) so multiple exports taken
    // the same day don't overwrite each other / are easy to tell apart.
    const timestamp = new Date().toISOString().replace(/:/g, '-').replace(/\.\d+Z$/, '');

    const link = document.createElement('a');
    link.href = url;
    link.download = `go-gather-backup-${timestamp}.json`;
    link.click();

    URL.revokeObjectURL(url);
  }

  triggerImport(): void {
    this.importFileInput?.nativeElement.click();
  }

  onImportFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';

    if (!file) {
      return;
    }

    file
      .text()
      .then(text => {
        const bundle = this.parseExportBundle(JSON.parse(text));

        this.userDataService.importBundle(bundle).subscribe({
          next: () => {
            this.userSettings = this.userDataService.getUserSettings();
            this.generationToPokemonMap = this.filterService.groupPokemonByGeneration(
              this.userSettings
            );
            this.updateHeaderText();
          },
          error: err => console.error('Failed to import data', err),
        });
      })
      .catch(err => console.error('Failed to read import file', err));
  }

  /** Accepts either the current bundle format or a bare progress-entry array
   * from before excluded patterns were included in exports, so an older
   * backup file can still be imported. */
  private parseExportBundle(parsed: unknown): ExportBundle {
    if (Array.isArray(parsed)) {
      return {
        version: 1,
        exportedAt: new Date().toISOString(),
        progress: parsed,
        excludedNamePatterns: this.userDataService.getUserSettings().excludedNamePatterns,
        excludedDexNumbers: this.userDataService.getUserSettings().excludedDexNumbers,
        excludedShinyDexNumbers: this.userDataService.getUserSettings().excludedShinyDexNumbers,
        excludedShinyNamePatterns:
          this.userDataService.getUserSettings().excludedShinyNamePatterns,
        userTags: this.userDataService.getUserSettings().userTags,
        presetQueries: this.userDataService.getUserSettings().presetQueries,
      };
    }

    if (
      parsed &&
      typeof parsed === 'object' &&
      Array.isArray((parsed as ExportBundle).progress)
    ) {
      const bundle = parsed as ExportBundle;
      return {
        version: 1,
        exportedAt: bundle.exportedAt ?? new Date().toISOString(),
        progress: bundle.progress,
        excludedNamePatterns: bundle.excludedNamePatterns ?? [],
        excludedDexNumbers: bundle.excludedDexNumbers ?? [],
        excludedShinyDexNumbers: bundle.excludedShinyDexNumbers ?? [],
        excludedShinyNamePatterns: bundle.excludedShinyNamePatterns ?? [],
        userTags: bundle.userTags ?? [],
        presetQueries: bundle.presetQueries ?? [],
      };
    }

    throw new Error('Unrecognized backup file format');
  }
}
