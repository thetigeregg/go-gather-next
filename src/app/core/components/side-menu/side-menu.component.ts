import { Component } from '@angular/core';
import { AccordionModule } from 'primeng/accordion';
import { PokedexType } from '@go-gather/shared';
import { SettingsDialogComponent } from '../settings-dialog/settings-dialog.component';
import { SearchStringsDialogComponent } from '../search-strings-dialog/search-strings-dialog.component';
import { PresetQueriesDialogComponent } from '../preset-queries-dialog/preset-queries-dialog.component';
import {
  RegionFilter,
  ShinyFilter,
  UserDataService,
  UserSettings,
} from '../../services/user-data.service';

const POKEDEX_TYPE_LABELS: Record<PokedexType, string> = {
  regular: 'Regular Pokedex',
  mega: 'Mega Pokedex',
  max: 'GMax Pokedex',
  dmax: 'DMax Pokedex',
  xxl: 'XXL Pokedex',
  xxs: 'XXS Pokedex',
};

const SHINY_FILTER_LABELS: Record<ShinyFilter, string> = {
  all: 'All Forms',
  shiny: 'Shiny Only',
  'non-shiny': 'Non-Shiny Only',
};

const REGION_FILTER_LABELS: Record<RegionFilter, string> = {
  all: 'All Regions',
  kanto: 'Kanto',
  johto: 'Johto',
  hoenn: 'Hoenn',
  sinnoh: 'Sinnoh',
  unova: 'Unova',
  kalos: 'Kalos',
  alola: 'Alola',
  galar: 'Galar',
  hisui: 'Hisui',
  paldea: 'Paldea',
};

const REGION_FILTER_OPTIONS: RegionFilter[] = [
  'all',
  'kanto',
  'johto',
  'hoenn',
  'sinnoh',
  'unova',
  'kalos',
  'alola',
  'galar',
  'hisui',
  'paldea',
];

const POKEDEX_TYPE_OPTIONS: PokedexType[] = ['regular', 'mega', 'max', 'dmax', 'xxl', 'xxs'];
const SHINY_FILTER_OPTIONS: ShinyFilter[] = ['all', 'shiny', 'non-shiny'];

/** Which sidebar accordion tabs are expanded — purely UI-chrome state (not
 * a filter), so it's kept in its own localStorage key rather than bloating
 * `UserSettings`/going through `UserDataService`. */
const ACCORDION_STATE_KEY = 'sidebarAccordionState';

function loadActiveAccordionIndexes(): number[] {
  try {
    const raw = localStorage.getItem(ACCORDION_STATE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((value): value is number => typeof value === 'number') : [];
  } catch {
    return [];
  }
}

function saveActiveAccordionIndexes(indexes: number[]): void {
  localStorage.setItem(ACCORDION_STATE_KEY, JSON.stringify(indexes));
}

interface RadioOption {
  label: string;
  isSelected: boolean;
  command: () => void;
}

interface ToggleOption {
  label: string;
  tooltip: string;
  isOn: boolean;
  command: () => void;
}

@Component({
  selector: 'app-side-menu',
  standalone: true,
  imports: [
    AccordionModule,
    SearchStringsDialogComponent,
    PresetQueriesDialogComponent,
    SettingsDialogComponent,
  ],
  templateUrl: './side-menu.component.html',
  styleUrl: './side-menu.component.scss',
})
export class SideMenuComponent {
  pokedexTypeOptions: RadioOption[] = [];
  shinyFilterOptions: RadioOption[] = [];
  regionFilterOptions: RadioOption[] = [];
  toggleOptions: ToggleOption[] = [];

  pokedexTypeHeader = '';
  shinyFilterHeader = '';
  regionFilterHeader = '';
  optionsHeader = 'Options';

  showSearchStringsDialog = false;
  showPresetQueriesDialog = false;
  showSettingsDialog = false;

  activeAccordionIndexes: number[] = loadActiveAccordionIndexes();

  constructor(private userDataService: UserDataService) {
    this.refresh(this.userDataService.getUserSettings());
  }

  accordionActiveIndexChange(indexes: number | number[]): void {
    const normalized = Array.isArray(indexes) ? indexes : [indexes];
    this.activeAccordionIndexes = normalized;
    saveActiveAccordionIndexes(normalized);
  }

  private refresh(userSettings: UserSettings): void {
    this.pokedexTypeHeader = `Pokedex: ${POKEDEX_TYPE_LABELS[userSettings.pokedexType]}`;
    this.shinyFilterHeader = `Shiny Filter: ${SHINY_FILTER_LABELS[userSettings.shinyFilter]}`;
    this.regionFilterHeader = `Region: ${REGION_FILTER_LABELS[userSettings.regionFilter]}`;

    this.pokedexTypeOptions = POKEDEX_TYPE_OPTIONS.map(pokedexType => ({
      label: POKEDEX_TYPE_LABELS[pokedexType],
      isSelected: userSettings.pokedexType === pokedexType,
      command: () => this.updateSettings({ pokedexType }),
    }));

    this.shinyFilterOptions = SHINY_FILTER_OPTIONS.map(shinyFilter => ({
      label: SHINY_FILTER_LABELS[shinyFilter],
      isSelected: userSettings.shinyFilter === shinyFilter,
      command: () => this.updateSettings({ shinyFilter }),
    }));

    this.regionFilterOptions = REGION_FILTER_OPTIONS.map(regionFilter => ({
      label: REGION_FILTER_LABELS[regionFilter],
      isSelected: userSettings.regionFilter === regionFilter,
      command: () => this.updateSettings({ regionFilter }),
    }));

    this.toggleOptions = [
      this.buildToggleOption(
        'Uncaught Only',
        'showUncaughtOnly',
        'Hide Pokemon already marked caught',
        userSettings
      ),
      this.buildToggleOption(
        'Alternate Forms',
        'showAlternate',
        'Castform, Vivillon, etc',
        userSettings
      ),
      this.buildToggleOption(
        'Regional Forms',
        'showRegional',
        'Galarian, Alolan, etc',
        userSettings
      ),
      this.buildToggleOption(
        'Gender Forms',
        'showGender',
        'Forms with gender differences',
        userSettings
      ),
      this.buildToggleOption(
        'Costumes',
        'showCostume',
        'Costume Pokemon (e.g. Holiday, Party Hat)',
        userSettings
      ),
    ];
  }

  private buildToggleOption(
    label: string,
    settingKey: keyof UserSettings,
    tooltip: string,
    userSettings: UserSettings
  ): ToggleOption {
    return {
      label,
      tooltip,
      isOn: !!userSettings[settingKey],
      command: () => this.toggleSetting(settingKey),
    };
  }

  private updateSettings(partialSettings: Partial<UserSettings>): void {
    const userSettings = this.userDataService.getUserSettings();
    const updatedSettings = { ...userSettings, ...partialSettings };

    this.userDataService.updateUserSettings(updatedSettings);
    this.refresh(updatedSettings);
  }

  private toggleSetting(settingKey: keyof UserSettings): void {
    const userSettings = this.userDataService.getUserSettings();
    const currentSetting = !!userSettings[settingKey];

    this.updateSettings({ [settingKey]: !currentSetting } as Partial<UserSettings>);
  }
}
