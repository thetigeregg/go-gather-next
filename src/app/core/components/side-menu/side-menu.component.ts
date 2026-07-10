import { Component } from '@angular/core';
import { MenuModule } from 'primeng/menu';
import { MenuItem, TooltipOptions } from 'primeng/api';
import { SearchStringsDialogComponent } from '../search-strings-dialog/search-strings-dialog.component';
import { UserDataService, UserSettings } from '../../services/user-data.service';

@Component({
  selector: 'app-side-menu',
  standalone: true,
  imports: [MenuModule, SearchStringsDialogComponent],
  templateUrl: './side-menu.component.html',
  styleUrl: './side-menu.component.scss',
})
export class SideMenuComponent {
  menuItems: MenuItem[] = [];
  showSearchStringsDialog = false;

  constructor(private userDataService: UserDataService) {
    this.setMenuItems(this.userDataService.getUserSettings());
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
        ],
      },
    ];
  }
}
