import { Component, EventEmitter, Input, Output } from '@angular/core';
import { DialogModule } from 'primeng/dialog';
import { PokedexType } from '@go-gather/shared';
import { SearchStringComponent } from '../search-string/search-string.component';
import { MultiSearchStringComponent } from '../multi-search-string/multi-search-string.component';
import { SearchStringService } from '../../services/search-string.service';
import { UserDataService } from '../../services/user-data.service';
import { GeneralUtil } from '../../utils/general.util';

export interface SearchStringConfig {
  name: string;
  value: string;
}

const DEFAULT_LABELS: Record<PokedexType, string> = {
  regular: 'Default (Non-Shiny)',
  mega: 'Mega',
  max: 'Max',
};

const SHINY_LABELS: Record<PokedexType, string> = {
  regular: 'Shiny',
  mega: 'Mega Shiny',
  max: 'Max Shiny',
};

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
  costumeConfigs: SearchStringConfig[] | null = null;

  constructor(
    private searchStringService: SearchStringService,
    private userDataService: UserDataService
  ) {}

  init(): void {
    this.defaultConfig = null;
    this.shinyConfig = null;
    this.genderConfigs = null;
    this.altRegionConfigs = null;
    this.costumeConfigs = null;

    this.searchStringService.init();
    this.createConfigs();
  }

  /**
   * Every category is always attempted regardless of the main grid's own
   * Shiny Filter/Regional Forms/Gender Forms settings — Search Strings is a
   * separate, deliberately exhaustive tool for finding what's uncaught, not
   * a mirror of the current view. Each section still only renders if it
   * actually has matching uncaught entries (the null/empty checks below).
   *
   * The Default/Shiny section labels are chosen from whichever pokedex type
   * is currently selected (Regular/Mega/Max) — SearchStringService.init()
   * already scopes `missingEntries` to that same pokedex type, so "Default"
   * wouldn't read correctly once it's actually a list of Mega/Gigantamax
   * species names rather than regular-dex ones.
   */
  createConfigs(): void {
    const { pokedexType } = this.userDataService.getUserSettings();

    const defaultSearchString = this.searchStringService.getDefaultSearchString();

    if (defaultSearchString) {
      this.defaultConfig = {
        name: DEFAULT_LABELS[pokedexType],
        value: defaultSearchString,
      };
    }

    const shinySearchString = this.searchStringService.getShinySearchString();

    if (shinySearchString) {
      this.shinyConfig = {
        name: SHINY_LABELS[pokedexType],
        value: shinySearchString,
      };
    }

    // Mega/Gigantamax entries have no gender or regional-form dimension in
    // this app's data model — the sections would otherwise render as a bare
    // group header with nothing underneath (an empty configs array is
    // truthy, so `@if (genderConfigs)`/`@if (altRegionConfigs)` in the
    // template can't tell "no matches" apart from "not applicable" on their
    // own). Leaving these `null` for Mega/Max hides the section entirely,
    // same as if there were never a category to compute in the first place.
    if (pokedexType !== 'regular') {
      return;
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

    const costumeConfigs: SearchStringConfig[] = [];

    const costumeSearchString = this.searchStringService.getCostumeSearchString();

    if (costumeSearchString) {
      costumeConfigs.push({ name: 'Costume (Non-Shiny)', value: costumeSearchString });
    }

    const costumeShinySearchString = this.searchStringService.getCostumeSearchString('shiny');

    if (costumeShinySearchString) {
      costumeConfigs.push({ name: 'Costume (Shiny)', value: costumeShinySearchString });
    }

    const costumeMaleSearchString = this.searchStringService.getCostumeMaleSearchString();

    if (costumeMaleSearchString) {
      costumeConfigs.push({ name: 'Costume Male (Non-Shiny)', value: costumeMaleSearchString });
    }

    const costumeFemaleSearchString = this.searchStringService.getCostumeFemaleSearchString();

    if (costumeFemaleSearchString) {
      costumeConfigs.push({ name: 'Costume Female (Non-Shiny)', value: costumeFemaleSearchString });
    }

    const costumeShinyMaleSearchString = this.searchStringService.getCostumeMaleSearchString('shiny');

    if (costumeShinyMaleSearchString) {
      costumeConfigs.push({ name: 'Costume Male (Shiny)', value: costumeShinyMaleSearchString });
    }

    const costumeShinyFemaleSearchString =
      this.searchStringService.getCostumeFemaleSearchString('shiny');

    if (costumeShinyFemaleSearchString) {
      costumeConfigs.push({ name: 'Costume Female (Shiny)', value: costumeShinyFemaleSearchString });
    }

    this.costumeConfigs = costumeConfigs;
  }

  dialogHidden(): void {
    this.hide.emit();
  }
}
