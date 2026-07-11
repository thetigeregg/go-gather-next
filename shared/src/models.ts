export enum Region {
  Alola = 'alola',
  Galar = 'galar',
  Hisui = 'hisui',
  Paldea = 'paldea',
}

export type PokemonClass =
  | 'POKEMON_CLASS_LEGENDARY'
  | 'POKEMON_CLASS_MYTHIC'
  | 'POKEMON_CLASS_ULTRA_BEAST';

/**
 * Which pokedex a catalog entry belongs to. Mega and Gigantamax entries are
 * event/battle-mechanic variants tracked separately from the regular dex —
 * pokemon-go-api models Mega via a distinct `megaEvolutions` object and
 * Gigantamax via an `assetForms` entry with `form: "GIGANTAMAX"`, neither of
 * which has its own dexNr, so they're tagged here rather than inferable from
 * dexNr/generation alone.
 */
export type PokedexType = 'regular' | 'mega' | 'max';

/**
 * One catchable variant: a species + form + costume + gender + shiny
 * combination. This is the flattened row the sync script writes to
 * `pokemon_catalog` and the row the frontend renders as a single
 * "gather entry" card.
 */
export interface CatalogEntry {
  id: string;
  dexNr: number;
  generation: number;
  speciesId: string;
  formId: string;
  name: string;
  speciesName: string;
  imgUrl: string;
  isShiny: boolean;
  isFemale: boolean;
  form: string | null;
  costume: string | null;
  region: Region | null;
  primaryType: string;
  secondaryType: string | null;
  pokemonClass: PokemonClass | null;
  /** True for the plain species/region-form row with no costume/form/gender variant. */
  isBaseForm: boolean;
  pokedexType: PokedexType;
  order: number;
}

export interface ProgressEntry {
  catalogEntryId: string;
  caught: boolean;
  updatedAt: string;
}

/**
 * A full user-data backup: caught progress plus the excluded-patterns
 * filters (name regex + dex numbers). `version` is bumped whenever the
 * shape changes, so a future import can detect and migrate an older file
 * instead of silently misreading it.
 */
export interface ExportBundle {
  version: 1;
  exportedAt: string;
  progress: ProgressEntry[];
  excludedNamePatterns: string[];
  excludedDexNumbers: number[];
  excludedShinyDexNumbers: number[];
  userTags: string[];
}
