import { Component, ViewChild, ElementRef } from '@angular/core';
import { MenuModule } from 'primeng/menu';
import { MenuItem, TooltipOptions } from 'primeng/api';
import { ExportBundle, PokedexType } from '@go-gather/shared';
import { ExcludedPatternsDialogComponent } from '../excluded-patterns-dialog/excluded-patterns-dialog.component';
import { SearchStringsDialogComponent } from '../search-strings-dialog/search-strings-dialog.component';
import { ShinyFilter, UserDataService, UserSettings } from '../../services/user-data.service';

const POKEDEX_TYPE_LABELS: Record<PokedexType, string> = {
  regular: 'Regular Pokedex',
  mega: 'Mega Pokedex',
  max: 'Max Pokedex',
};

const SHINY_FILTER_LABELS: Record<ShinyFilter, string> = {
  all: 'All Forms',
  shiny: 'Shiny Only',
  'non-shiny': 'Non-Shiny Only',
};

@Component({
  selector: 'app-side-menu',
  standalone: true,
  imports: [MenuModule, SearchStringsDialogComponent, ExcludedPatternsDialogComponent],
  templateUrl: './side-menu.component.html',
  styleUrl: './side-menu.component.scss',
})
export class SideMenuComponent {
  @ViewChild('importFileInput') importFileInput?: ElementRef<HTMLInputElement>;

  pokedexTypeItems: MenuItem[] = [];
  shinyFilterItems: MenuItem[] = [];
  menuItems: MenuItem[] = [];
  showSearchStringsDialog = false;
  showExcludedPatternsDialog = false;

  constructor(private userDataService: UserDataService) {
    const userSettings = this.userDataService.getUserSettings();
    this.setPokedexTypeItems(userSettings);
    this.setShinyFilterItems(userSettings);
    this.setMenuItems(userSettings);
  }

  private setPokedexType(pokedexType: PokedexType): void {
    const userSettings = this.userDataService.getUserSettings();
    const updatedSettings = { ...userSettings, pokedexType };

    this.userDataService.updateUserSettings(updatedSettings);

    this.setPokedexTypeItems(updatedSettings);
  }

  private setPokedexTypeItems(userSettings: UserSettings): void {
    const pokedexTypes: PokedexType[] = ['regular', 'mega', 'max'];

    this.pokedexTypeItems = [
      {
        label: 'Pokedex',
        items: pokedexTypes.map(pokedexType => {
          const isSelected = userSettings.pokedexType === pokedexType;
          return {
            label: POKEDEX_TYPE_LABELS[pokedexType],
            icon: `pi ${isSelected ? 'pi-check' : 'pi-circle'}`,
            styleClass: isSelected ? 'menu-item-selected' : 'menu-item-disabled',
            command: () => this.setPokedexType(pokedexType),
          };
        }),
      },
    ];
  }

  private setShinyFilter(shinyFilter: ShinyFilter): void {
    const userSettings = this.userDataService.getUserSettings();
    const updatedSettings = { ...userSettings, shinyFilter };

    this.userDataService.updateUserSettings(updatedSettings);

    this.setShinyFilterItems(updatedSettings);
  }

  private setShinyFilterItems(userSettings: UserSettings): void {
    const shinyFilters: ShinyFilter[] = ['all', 'shiny', 'non-shiny'];

    this.shinyFilterItems = [
      {
        label: 'Shiny Filter',
        items: shinyFilters.map(shinyFilter => {
          const isSelected = userSettings.shinyFilter === shinyFilter;
          return {
            label: SHINY_FILTER_LABELS[shinyFilter],
            icon: `pi ${isSelected ? 'pi-check' : 'pi-circle'}`,
            styleClass: isSelected ? 'menu-item-selected' : 'menu-item-disabled',
            command: () => this.setShinyFilter(shinyFilter),
          };
        }),
      },
    ];
  }

  private toggleSetting(settingKey: keyof UserSettings): void {
    const userSettings = this.userDataService.getUserSettings();
    const currentSetting = !!userSettings[settingKey];

    const updatedSetting = { ...userSettings, [settingKey]: !currentSetting };

    this.userDataService.updateUserSettings(updatedSetting);

    this.setMenuItems(updatedSetting);
  }

  private toggleMenuItem(
    label: string,
    settingKey: keyof UserSettings,
    tooltipLabel: string,
    userSettings: UserSettings
  ): MenuItem {
    const isOn = !!userSettings?.[settingKey];
    return {
      label,
      icon: `pi ${isOn ? 'pi-check' : 'pi-times'}`,
      styleClass: isOn ? 'menu-item-selected' : 'menu-item-disabled',
      command: () => this.toggleSetting(settingKey),
      tooltipOptions: {
        tooltipLabel,
        tooltipPosition: 'left',
        tooltipEvent: 'hover',
      } as TooltipOptions,
    };
  }

  private setMenuItems(userSettings: UserSettings): void {
    this.menuItems = [
      {
        label: 'Options',
        items: [
          this.toggleMenuItem(
            'Uncaught Only',
            'showUncaughtOnly',
            'Hide Pokemon already marked caught',
            userSettings
          ),
          this.toggleMenuItem(
            'Alternate Forms',
            'showAlternate',
            'Castform, Vivillon, etc',
            userSettings
          ),
          this.toggleMenuItem(
            'Regional Forms',
            'showRegional',
            'Galarian, Alolan, etc',
            userSettings
          ),
          this.toggleMenuItem(
            'Gender Forms',
            'showGender',
            'Forms with gender differences',
            userSettings
          ),
          this.toggleMenuItem(
            'Costumes',
            'showCostume',
            'Costume Pokemon (e.g. Holiday, Party Hat)',
            userSettings
          ),
        ],
      },
      {
        label: 'Utilities',
        items: [
          {
            label: 'Search Strings',
            icon: 'pi pi-search',
            command: () => (this.showSearchStringsDialog = true),
          },
          {
            label: 'Excluded Patterns',
            icon: 'pi pi-filter-slash',
            command: () => (this.showExcludedPatternsDialog = true),
          },
          {
            label: 'Export Data',
            icon: 'pi pi-download',
            command: () => this.exportBundle(),
          },
          {
            label: 'Import Data',
            icon: 'pi pi-upload',
            command: () => this.importFileInput?.nativeElement.click(),
          },
        ],
      },
    ];
  }

  private exportBundle(): void {
    const bundle = this.userDataService.exportBundle();
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = `go-gather-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();

    URL.revokeObjectURL(url);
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
            const userSettings = this.userDataService.getUserSettings();
            this.setPokedexTypeItems(userSettings);
            this.setShinyFilterItems(userSettings);
            this.setMenuItems(userSettings);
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
      };
    }

    throw new Error('Unrecognized backup file format');
  }
}
