import { Injectable } from '@angular/core';
import { CatalogEntry, Region } from '@go-gather/shared';
import { PokeDataService } from './poke-data.service';
import { UserDataService } from './user-data.service';

type Palette = 'default' | 'shiny';
type GenderFilter = 'male' | 'female' | 'genderless';

@Injectable({
  providedIn: 'root',
})
export class SearchStringService {
  private missingEntries: CatalogEntry[] = [];
  private readonly excludes = [
    '#shiny dex',
    '#living dex',
    'xxl',
    'xxs',
    'costume',
    'spinda',
    'unown',
    'rotom',
    'furfrou',
    'larvesta',
    'sinistea',
  ];

  constructor(
    private userDataService: UserDataService,
    private pokeDataService: PokeDataService
  ) {}

  init(): void {
    const entryStates = this.userDataService.getAllEntryStates();
    this.missingEntries = this.pokeDataService.catalog.filter(
      entry => !entryStates.get(entry.id)
    );
  }

  getDefaultSearchString(): string | null {
    return this.getSearchString('default');
  }

  getShinySearchString(): string | null {
    return this.getSearchString('shiny');
  }

  getDefaultMaleSearchString(): string | null {
    return this.getSearchString('default', 'male');
  }

  getDefaultFemaleSearchString(): string | null {
    return this.getSearchString('default', 'female');
  }

  getShinyMaleSearchString(): string | null {
    return this.getSearchString('shiny', 'male');
  }

  getShinyFemaleSearchString(): string | null {
    return this.getSearchString('shiny', 'female');
  }

  getAltRegionSearchStrings(desiredPalette: Palette = 'default'): Map<string, string> {
    const altRegions: Region[] = [Region.Alola, Region.Galar, Region.Hisui, Region.Paldea];
    const searchStrings = new Map<string, string>();

    for (const region of altRegions) {
      const regionSearchString = this.getSearchString(desiredPalette, 'genderless', region);

      if (regionSearchString && regionSearchString.trim().length > 0) {
        searchStrings.set(region.toString(), regionSearchString);
      }
    }

    return searchStrings;
  }

  private getSearchString(
    desiredPalette: Palette,
    desiredGender: GenderFilter = 'genderless',
    desiredAltRegion: Region | null = null
  ): string | null {
    const missingEntriesForConfig = this.missingEntries.filter(entry => {
      if (desiredPalette === 'default' && entry.isShiny) {
        return false;
      }

      if (desiredPalette === 'shiny' && !entry.isShiny) {
        return false;
      }

      const entryGender: GenderFilter = entry.isFemale ? 'female' : 'genderless';

      if (desiredGender === 'genderless' && entryGender === 'female') {
        return false;
      }

      if ((desiredGender === 'male' || desiredGender === 'female') && desiredGender !== entryGender) {
        return false;
      }

      if (desiredGender !== 'female' && entryGender === 'female') {
        return false;
      }

      if (desiredAltRegion && entry.region !== desiredAltRegion) {
        return false;
      }

      return true;
    });

    if (missingEntriesForConfig.length === 0) {
      return null;
    }

    const missingEntriesList = [
      ...new Set(missingEntriesForConfig.map(entry => entry.speciesName.toLowerCase())),
    ].join(',+');

    let searchString = missingEntriesList;

    if (desiredPalette === 'shiny') {
      searchString = `shiny&+${searchString}`;
    } else {
      searchString = `!shiny&+${searchString}`;
    }

    if (desiredGender !== 'genderless') {
      searchString = `${desiredGender}&${searchString}`;
    }

    if (desiredAltRegion) {
      searchString = `${desiredAltRegion.toString().toLowerCase()}&${searchString}`;
    }

    return `${searchString}&!${this.excludes.join('&!')}`;
  }
}
