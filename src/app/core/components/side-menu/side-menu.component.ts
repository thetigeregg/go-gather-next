import { Component } from '@angular/core';
import { MenuModule } from 'primeng/menu';
import { MenuItem, TooltipOptions } from 'primeng/api';
import { PokedexType } from '@go-gather/shared';
import { ExcludedPatternsDialogComponent } from '../excluded-patterns-dialog/excluded-patterns-dialog.component';
import { SearchStringsDialogComponent } from '../search-strings-dialog/search-strings-dialog.component';
import { UserDataService, UserSettings } from '../../services/user-data.service';

const POKEDEX_TYPE_LABELS: Record<PokedexType, string> = {
  regular: 'Regular Pokedex',
  mega: 'Mega Pokedex',
  max: 'Max Pokedex',
};

@Component({
  selector: 'app-side-menu',
  standalone: true,
  imports: [MenuModule, SearchStringsDialogComponent, ExcludedPatternsDialogComponent],
  templateUrl: './side-menu.component.html',
  styleUrl: './side-menu.component.scss',
})
export class SideMenuComponent {
  pokedexTypeItems: MenuItem[] = [];
  menuItems: MenuItem[] = [];
  showSearchStringsDialog = false;
  showExcludedPatternsDialog = false;

  constructor(private userDataService: UserDataService) {
    const userSettings = this.userDataService.getUserSettings();
    this.setPokedexTypeItems(userSettings);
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
        items: pokedexTypes.map(pokedexType => ({
          label: POKEDEX_TYPE_LABELS[pokedexType],
          icon: `pi ${userSettings.pokedexType === pokedexType ? 'pi-check' : 'pi-circle'}`,
          command: () => this.setPokedexType(pokedexType),
        })),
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

  private setMenuItems(userSettings: UserSettings): void {
    this.menuItems = [
      {
        label: 'Options',
        items: [
          {
            label: 'Shiny Forms',
            icon: `pi ${userSettings?.showShiny ? 'pi-check' : 'pi-times'}`,
            command: () => this.toggleSetting('showShiny'),
            tooltipOptions: {
              tooltipLabel: 'Shiny color palette',
              tooltipPosition: 'left',
              tooltipEvent: 'hover',
            } as TooltipOptions,
          },
          {
            label: 'Alternate Forms',
            icon: `pi ${userSettings?.showAlternate ? 'pi-check' : 'pi-times'}`,
            command: () => this.toggleSetting('showAlternate'),
            tooltipOptions: {
              tooltipLabel: 'Castform, Vivillon, etc',
              tooltipPosition: 'left',
              tooltipEvent: 'hover',
            } as TooltipOptions,
          },
          {
            label: 'Regional Forms',
            icon: `pi ${userSettings?.showRegional ? 'pi-check' : 'pi-times'}`,
            command: () => this.toggleSetting('showRegional'),
            tooltipOptions: {
              tooltipLabel: 'Galarian, Alolan, etc',
              tooltipPosition: 'left',
              tooltipEvent: 'hover',
            } as TooltipOptions,
          },
          {
            label: 'Gender Forms',
            icon: `pi ${userSettings?.showGender ? 'pi-check' : 'pi-times'}`,
            command: () => this.toggleSetting('showGender'),
            tooltipOptions: {
              tooltipLabel: 'Forms with gender differences',
              tooltipPosition: 'left',
              tooltipEvent: 'hover',
            } as TooltipOptions,
          },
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
        ],
      },
    ];
  }
}
