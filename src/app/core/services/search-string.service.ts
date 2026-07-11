import { Injectable } from '@angular/core';
import { CatalogEntry, Region as RegionEnum } from '@go-gather/shared';
import { SearchQueryBuilder, or, term } from '../search-engine/search-query.builder';
import { Region as SearchRegion } from '../search-engine/search-query.model';
import { PokeDataService } from './poke-data.service';
import { UserDataService } from './user-data.service';

type Palette = 'default' | 'shiny';
type GenderFilter = 'male' | 'female' | 'genderless';

/** `@go-gather/shared`'s `Region` enum values (lowercase region names) line
 * up 1:1 with the search engine's `Region` term values, so this is a type
 * assertion rather than a lookup table — kept as a named cast so a future
 * mismatch between the two Region shapes fails loudly instead of silently
 * emitting a wrong keyword. */
function toSearchRegion(region: RegionEnum): SearchRegion {
  return region.toString() as SearchRegion;
}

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
    const altRegions: RegionEnum[] = [
      RegionEnum.Alola,
      RegionEnum.Galar,
      RegionEnum.Hisui,
      RegionEnum.Paldea,
    ];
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
    desiredAltRegion: RegionEnum | null = null,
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

    const speciesNames = [
      ...new Set(missingEntriesForConfig.map(entry => entry.speciesName.toLowerCase())),
    ];

    const builder = new SearchQueryBuilder();

    if (desiredPalette === 'shiny') {
      builder.add({ kind: 'keyword', value: 'shiny' });
    } else {
      builder.addNegated({ kind: 'keyword', value: 'shiny' });
    }

    // Each species name is its own `+family` term ANDed together — matching
    // the previous implementation's `,+` join, which (per the search bar's
    // own comma-vs-plus semantics) is really "family OR family OR ...", not
    // an AND of families. `+a,+b` reads as "family of a, OR family of b" —
    // expressed here as an `or` node so the engine's AND/OR distinction
    // stays accurate rather than silently mis-modeling it as one AND term.
    const speciesNode =
      speciesNames.length === 1
        ? term({ kind: 'family', value: speciesNames[0] })
        : or(...speciesNames.map(name => term({ kind: 'family', value: name })));
    builder.addNode(speciesNode);

    if (desiredGender !== 'genderless') {
      builder.add({ kind: 'gender', value: desiredGender });
    }

    if (desiredAltRegion) {
      builder.add({ kind: 'region', value: toSearchRegion(desiredAltRegion) });
    }

    if (desiredCostume) {
      builder.add({ kind: 'keyword', value: 'costume' });
    }

    // "costume" is a real category now (see desiredCostume above), so it's
    // excluded from the hardcoded suffix here to avoid contradicting a
    // costume search string with its own `&!costume`, while still keeping
    // costumes out of every other (non-costume) category's results.
    const excludes = desiredCostume ? this.excludes.filter(value => value !== 'costume') : this.excludes;

    for (const excludedValue of excludes) {
      builder.addNegated({ kind: 'raw', value: excludedValue });
    }

    return builder.build();
  }
}
