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
  order: number;
}

export interface ProgressEntry {
  catalogEntryId: string;
  caught: boolean;
  updatedAt: string;
}
