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
    const { pokedexType, excludedNamePatterns, excludedDexNumbers, excludedShinyDexNumbers } =
      this.userDataService.getUserSettings();

    const excludedPatterns = this.compileExcludedPatterns(excludedNamePatterns);
    const excludedDexNumberSet = new Set(excludedDexNumbers);
    const excludedShinyDexNumberSet = new Set(excludedShinyDexNumbers);

    // Without this, Mega/Gigantamax entries (which share the same speciesName
    // and dexNr as their regular-dex counterpart, e.g. "Mega Venusaur" and
    // "Venusaur (Gigantamax)" both have speciesName "Venusaur") leaked their
    // species name into Regular-pokedex search strings whenever they were
    // uncaught and non-excluded — even though the main grid only shows one
    // pokedex type at a time and Excluded Patterns correctly filtered the
    // regular-dex forms themselves.
    this.missingEntries = this.pokeDataService.catalog.filter(
      entry =>
        entry.pokedexType === pokedexType &&
        !entryStates.get(entry.id) &&
        !excludedDexNumberSet.has(entry.dexNr) &&
        !(entry.isShiny && excludedShinyDexNumberSet.has(entry.dexNr)) &&
        !this.isExcludedByName(entry, excludedPatterns)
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

  getCostumeSearchString(desiredPalette: Palette = 'default'): string | null {
    return this.getSearchString(desiredPalette, 'genderless', null, true);
  }

  getCostumeMaleSearchString(desiredPalette: Palette = 'default'): string | null {
    return this.getSearchString(desiredPalette, 'male', null, true);
  }

  getCostumeFemaleSearchString(desiredPalette: Palette = 'default'): string | null {
    return this.getSearchString(desiredPalette, 'female', null, true);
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

  /**
   * Invalid regex patterns (e.g. a user mid-typing an unclosed group) are
   * dropped rather than thrown, matching FilterService's equivalent guard,
   * so a malformed Excluded Patterns entry can't break search strings.
   */
  private compileExcludedPatterns(patterns: string[]): RegExp[] {
    return patterns.flatMap(pattern => {
      try {
        return [new RegExp(pattern, 'i')];
      } catch {
        return [];
      }
    });
  }

  private isExcludedByName(entry: CatalogEntry, excludedPatterns: RegExp[]): boolean {
    return excludedPatterns.some(pattern => pattern.test(entry.name));
  }

  private getSearchString(
    desiredPalette: Palette,
    desiredGender: GenderFilter = 'genderless',
    desiredAltRegion: Region | null = null,
    desiredCostume = false
  ): string | null {
    const missingEntriesForConfig = this.missingEntries.filter(entry => {
      if (desiredPalette === 'default' && entry.isShiny) {
        return false;
      }

      if (desiredPalette === 'shiny' && !entry.isShiny) {
        return false;
      }

      if (desiredCostume && !entry.costume) {
        return false;
      }

      if (!desiredCostume && entry.costume) {
        return false;
      }

      // CatalogEntry only ever tracks `isFemale` — there's no true "male"
      // flag, so `entryGender` can only be 'female' or 'genderless'. "Male"
      // and "genderless" both therefore mean the same thing here: not
      // female. Requiring an exact 'male' match (as an earlier version of
      // this check did) meant every entry got excluded whenever a "male"
      // search string was requested, since entryGender could never equal
      // 'male' — Male (Non-Shiny)/(Shiny) always returned null as a result.
      const entryGender: GenderFilter = entry.isFemale ? 'female' : 'genderless';

      if (desiredGender === 'female' && entryGender !== 'female') {
        return false;
      }

      if ((desiredGender === 'male' || desiredGender === 'genderless') && entryGender === 'female') {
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

    if (desiredCostume) {
      searchString = `costume&${searchString}`;
    }

    // "costume" is a real category now (see desiredCostume above), so it's
    // excluded from the hardcoded suffix here to avoid contradicting a
    // costume search string with its own `&!costume`, while still keeping
    // costumes out of every other (non-costume) category's results.
    const excludes = desiredCostume ? this.excludes.filter(term => term !== 'costume') : this.excludes;

    return `${searchString}&!${excludes.join('&!')}`;
  }
}
