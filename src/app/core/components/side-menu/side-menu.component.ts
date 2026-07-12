import { Component } from '@angular/core';
import { MenuModule } from 'primeng/menu';
import { MenuItem, TooltipOptions } from 'primeng/api';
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
  max: 'Max Pokedex',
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

@Component({
  selector: 'app-side-menu',
  standalone: true,
  imports: [
    MenuModule,
    SearchStringsDialogComponent,
    PresetQueriesDialogComponent,
    SettingsDialogComponent,
  ],
  templateUrl: './side-menu.component.html',
  styleUrl: './side-menu.component.scss',
})
export class SideMenuComponent {
  pokedexTypeItems: MenuItem[] = [];
  shinyFilterItems: MenuItem[] = [];
  regionFilterItems: MenuItem[] = [];
  menuItems: MenuItem[] = [];
  settingsMenuItems: MenuItem[] = [];
  showSearchStringsDialog = false;
  showPresetQueriesDialog = false;
  showSettingsDialog = false;

  constructor(private userDataService: UserDataService) {
    const userSettings = this.userDataService.getUserSettings();
    this.setPokedexTypeItems(userSettings);
    this.setShinyFilterItems(userSettings);
    this.setRegionFilterItems(userSettings);
    this.setMenuItems(userSettings);
    this.setSettingsMenuItems();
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

  private setRegionFilter(regionFilter: RegionFilter): void {
    const userSettings = this.userDataService.getUserSettings();
    const updatedSettings = { ...userSettings, regionFilter };

    this.userDataService.updateUserSettings(updatedSettings);

    this.setRegionFilterItems(updatedSettings);
  }

  private setRegionFilterItems(userSettings: UserSettings): void {
    this.regionFilterItems = [
      {
        label: 'Region',
        items: REGION_FILTER_OPTIONS.map(regionFilter => {
          const isSelected = userSettings.regionFilter === regionFilter;
          return {
            label: REGION_FILTER_LABELS[regionFilter],
            icon: `pi ${isSelected ? 'pi-check' : 'pi-circle'}`,
            styleClass: isSelected ? 'menu-item-selected' : 'menu-item-disabled',
            command: () => this.setRegionFilter(regionFilter),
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
            label: 'Preset Queries',
            icon: 'pi pi-list',
            command: () => (this.showPresetQueriesDialog = true),
          },
        ],
      },
    ];
  }

  private setSettingsMenuItems(): void {
    this.settingsMenuItems = [
      {
        items: [
          {
            label: 'Settings',
            icon: 'pi pi-cog',
            command: () => (this.showSettingsDialog = true),
          },
        ],
      },
    ];
  }
}
