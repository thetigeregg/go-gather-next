import { Injectable } from '@angular/core';
import { CatalogEntry } from '@go-gather/shared';
import { PokeDataService } from './poke-data.service';
import { UserSettings } from './user-data.service';

export interface SpeciesGroup {
  dexNr: number;
  speciesId: string;
  speciesName: string;
  entries: CatalogEntry[];
}

export interface Generation {
  generationName: string;
  speciesList: SpeciesGroup[];
}

@Injectable({
  providedIn: 'root',
})
export class FilterService {
  constructor(private pokeDataService: PokeDataService) {}

  groupPokemonByGeneration(userSettings: UserSettings): Generation[] {
    const visibleEntries = this.pokeDataService.catalog.filter(
      entry => entry.pokedexType === userSettings.pokedexType && this.isEntryVisible(entry, userSettings)
    );

    const speciesGroups = this.groupBySpecies(visibleEntries);
    const generations = new Map<number, SpeciesGroup[]>();

    for (const group of speciesGroups) {
      const generation = group.entries[0].generation;
      const groupsForGeneration = generations.get(generation) ?? [];
      groupsForGeneration.push(group);
      generations.set(generation, groupsForGeneration);
    }

    return Array.from(generations.entries())
      .sort(([genA], [genB]) => genA - genB)
      .map(([generation, speciesList]) => ({
        generationName: `Generation ${generation}`,
        speciesList,
      }));
  }

  private isEntryVisible(entry: CatalogEntry, userSettings: UserSettings): boolean {
    if (entry.isShiny && !userSettings.showShiny) {
      return false;
    }

    if (entry.region && !userSettings.showRegional) {
      return false;
    }

    if ((entry.form || entry.costume) && !userSettings.showAlternate) {
      return false;
    }

    if (entry.isFemale && !userSettings.showGender) {
      return false;
    }

    return true;
  }

  private groupBySpecies(entries: CatalogEntry[]): SpeciesGroup[] {
    const groups = new Map<string, SpeciesGroup>();

    for (const entry of entries) {
      const key = entry.speciesId;
      const existing = groups.get(key);

      if (existing) {
        existing.entries.push(entry);
      } else {
        groups.set(key, {
          dexNr: entry.dexNr,
          speciesId: entry.speciesId,
          speciesName: entry.speciesName,
          entries: [entry],
        });
      }
    }

    return Array.from(groups.values()).sort((a, b) => a.dexNr - b.dexNr);
  }
}
