import { Component, EventEmitter, Input, Output } from '@angular/core';
import { DialogModule } from 'primeng/dialog';
import { SearchStringComponent } from '../search-string/search-string.component';
import { MultiSearchStringComponent } from '../multi-search-string/multi-search-string.component';
import { SearchStringService } from '../../services/search-string.service';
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

  constructor(private searchStringService: SearchStringService) {}

  init(): void {
    this.defaultConfig = null;
    this.shinyConfig = null;
    this.genderConfigs = null;
    this.altRegionConfigs = null;

    this.searchStringService.init();
    this.createConfigs();
  }

  /**
   * Every category is always attempted regardless of the main grid's own
   * Shiny Filter/Regional Forms/Gender Forms settings — Search Strings is a
   * separate, deliberately exhaustive tool for finding what's uncaught, not
   * a mirror of the current view. Each section still only renders if it
   * actually has matching uncaught entries (the null/empty checks below).
   */
  createConfigs(): void {
    const defaultSearchString = this.searchStringService.getDefaultSearchString();

    if (defaultSearchString) {
      this.defaultConfig = {
        name: 'Default (Non-Shiny)',
        value: defaultSearchString,
      };
    }

    const shinySearchString = this.searchStringService.getShinySearchString();

    if (shinySearchString) {
      this.shinyConfig = {
        name: 'Shiny',
        value: shinySearchString,
      };
    }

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

    this.genderConfigs = genderConfigs;

    const defaultAltRegionConfigs = this.searchStringService.getAltRegionSearchStrings();
    const shinyAltRegionConfigs = this.searchStringService.getAltRegionSearchStrings('shiny');

    // Both maps are keyed by the same region names (e.g. "alola"), so
    // merging them directly into one Map would let the shiny entry silently
    // overwrite the non-shiny one for every region that has both — losing
    // the non-shiny alt-region string entirely. Building the config list
    // from each map separately (with a distinguishing label) keeps both.
    this.altRegionConfigs = [
      ...Array.from(defaultAltRegionConfigs.entries()).map(([regionName, regionString]) => ({
        name: GeneralUtil.capitalizeFirstLetter(regionName),
        value: regionString,
      })),
      ...Array.from(shinyAltRegionConfigs.entries()).map(([regionName, regionString]) => ({
        name: `${GeneralUtil.capitalizeFirstLetter(regionName)} (Shiny)`,
        value: regionString,
      })),
    ];
  }

  dialogHidden(): void {
    this.hide.emit();
  }
}
