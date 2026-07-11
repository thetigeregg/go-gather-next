import { Component, EventEmitter, Input, Output } from '@angular/core';
import { DialogModule } from 'primeng/dialog';
import { SearchStringComponent } from '../search-string/search-string.component';
import { MultiSearchStringComponent } from '../multi-search-string/multi-search-string.component';
import { SearchStringService } from '../../services/search-string.service';
import { UserDataService } from '../../services/user-data.service';
import { GeneralUtil } from '../../utils/general.util';

export interface SearchStringConfig {
  name: string;
  value: string;
}

@Component({
  selector: 'app-search-strings-dialog',
  standalone: true,
  imports: [DialogModule, SearchStringComponent, MultiSearchStringComponent],
  templateUrl: './search-strings-dialog.component.html',
  styleUrl: './search-strings-dialog.component.scss',
})
export class SearchStringsDialogComponent {
  private _visible = false;

  @Input() set visible(newVisible: boolean) {
    if (newVisible) {
      this.init();
    }

    this._visible = newVisible;
  }

  get visible(): boolean {
    return this._visible;
  }

  @Output() hide = new EventEmitter<void>();

  defaultConfig: SearchStringConfig | null = null;
  shinyConfig: SearchStringConfig | null = null;
  genderConfigs: SearchStringConfig[] | null = null;
  altRegionConfigs: SearchStringConfig[] | null = null;

  constructor(
    private searchStringService: SearchStringService,
    private userDataService: UserDataService
  ) {}

  init(): void {
    this.defaultConfig = null;
    this.shinyConfig = null;
    this.genderConfigs = null;
    this.altRegionConfigs = null;

    this.searchStringService.init();
    this.createConfigs();
  }

  createConfigs(): void {
    const userSettings = this.userDataService.getUserSettings();

    const defaultSearchString = this.searchStringService.getDefaultSearchString();

    if (defaultSearchString) {
      this.defaultConfig = {
        name: 'Default (Non-Shiny)',
        value: defaultSearchString,
      };
    }

    if (userSettings.shinyFilter !== 'non-shiny') {
      const shinySearchString = this.searchStringService.getShinySearchString();

      if (shinySearchString) {
        this.shinyConfig = {
          name: 'Shiny',
          value: shinySearchString,
        };
      }
    }

    if (userSettings.showGender) {
      const genderConfigs: SearchStringConfig[] = [];

      const defaultMaleSearchString = this.searchStringService.getDefaultMaleSearchString();

      if (defaultMaleSearchString) {
        genderConfigs.push({
          name: 'Male (Non-Shiny)',
          value: defaultMaleSearchString,
        });
      }

      const defaultFemaleSearchString = this.searchStringService.getDefaultFemaleSearchString();

      if (defaultFemaleSearchString) {
        genderConfigs.push({
          name: 'Female (Non-Shiny)',
          value: defaultFemaleSearchString,
        });
      }

      if (userSettings.shinyFilter !== 'non-shiny') {
        const shinyMaleSearchString = this.searchStringService.getShinyMaleSearchString();

        if (shinyMaleSearchString) {
          genderConfigs.push({
            name: 'Male (Shiny)',
            value: shinyMaleSearchString,
          });
        }

        const shinyFemaleSearchString = this.searchStringService.getShinyFemaleSearchString();

        if (shinyFemaleSearchString) {
          genderConfigs.push({
            name: 'Female (Shiny)',
            value: shinyFemaleSearchString,
          });
        }
      }

      this.genderConfigs = genderConfigs;
    }

    if (userSettings.showRegional) {
      const defaultAltRegionConfigs = this.searchStringService.getAltRegionSearchStrings();

      let allAltRegionConfigs = new Map([...defaultAltRegionConfigs]);

      if (userSettings.shinyFilter !== 'non-shiny') {
        const shinyAltRegionConfigs = this.searchStringService.getAltRegionSearchStrings('shiny');

        allAltRegionConfigs = new Map([...allAltRegionConfigs, ...shinyAltRegionConfigs]);
      }

      this.altRegionConfigs = Array.from(allAltRegionConfigs.entries()).map(
        ([regionName, regionString]) => ({
          name: GeneralUtil.capitalizeFirstLetter(regionName),
          value: regionString,
        })
      );
    }
  }

  dialogHidden(): void {
    this.hide.emit();
  }
}
