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
 * dexNr/generation alone. `dmax` (Dynamax) is synthesized the same way via
 * an assetForms entry with `form: "DYNAMAX"`, added by sync.ts for
 * hand-curated species (see sync-overrides.json) since neither
 * pokemon-go-api nor PokeAPI has any per-species Dynamax signal at all.
 *
 * `costume` entries are, like Mega/GMax/DMax, real `assetForms` rows with
 * their own sprite — just keyed off a truthy `assetForm.costume` instead of
 * a reserved `form` value. Splitting them into their own pokedexType (rather
 * than leaving them inline in `regular`, distinguished only by the
 * `costume` field) keeps the Regular dex free of event-outfit clutter and
 * lets costumes get their own Default/Shiny search strings via the same
 * generic mechanism the other non-regular types already use.
 *
 * `xxl`/`xxs` are different in kind from all of the above: they're not a
 * form or battle mechanic at all, just a random size roll Niantic assigns
 * per-individual-catch, so there's no distinct sprite or upstream signal to
 * key off. transform.ts synthesizes one xxl and one xxs clone of every
 * `isBaseForm` regular entry (reusing its sprite as-is), purely so this app
 * can track "which species am I still missing an XXL/XXS catch of" as its
 * own independent checklist and generate matching search strings.
 */
export type PokedexType = 'regular' | 'mega' | 'max' | 'dmax' | 'costume' | 'xxl' | 'xxs';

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
 * One entry in sync-overrides.json's `implicitlyExcludedSearchTerms` list —
 * a built-in Pokemon GO search keyword/size/tag that generated search
 * strings exclude by default (e.g. `shadow`, `xxl`, `Trade`), so the app
 * doesn't suggest catching Pokemon the user isn't actually looking for.
 * Server-owned config (see `server/src/sync-overrides.json`), served to the
 * frontend via `GET /api/search-config` rather than baked into the synced
 * catalog/DB, since it's a runtime search-string concern rather than a
 * sync-time catalog one — editing the file and refreshing the app picks up
 * a change immediately, no `npm run sync` needed.
 */
export interface ImplicitlyExcludedSearchTerm {
  kind: 'keyword' | 'size' | 'tag';
  value: string;
  enabled: boolean;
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
  excludedShinyNamePatterns: string[];
  userTags: string[];
  presetQueries: PresetQuery[];
}

/**
 * A plain, serializable mirror of the app's `SearchTerm` union (defined in
 * `src/app/core/search-engine/search-query.model.ts`) — kept here, not
 * there, because `ExportBundle` must serialize preset queries and `shared`
 * cannot import from the app (server also depends on `shared`, and the
 * search engine is app-only UI/business logic the server never touches).
 * The app imports this type directly rather than declaring a duplicate,
 * and must keep it structurally identical to `SearchTerm` — the same
 * relationship `CatalogEntry` already has between `server/transform.ts`
 * and the app's `filter.service.ts`.
 */
export type SearchTermData =
  | { kind: 'name'; value: string }
  | { kind: 'family'; value: string }
  | { kind: 'nickname'; value: string }
  | { kind: 'tag'; value: string }
  | { kind: 'hasTag' }
  | { kind: 'region'; value: string }
  | { kind: 'keyword'; value: string }
  | { kind: 'type'; value: string }
  | { kind: 'gender'; value: string }
  | { kind: 'size'; value: string }
  | { kind: 'raidOrigin'; value: string }
  | { kind: 'move'; value: string }
  | { kind: 'moveType'; value: string }
  | { kind: 'fastMoveType'; value: string }
  | { kind: 'chargedMoveType'; value: string }
  | { kind: 'secondChargedMoveType'; value: string }
  | { kind: 'weather' }
  | { kind: 'special' }
  | { kind: 'weakAgainst'; value: string }
  | { kind: 'superEffectiveAgainst'; value: string }
  | { kind: 'numeric'; field: string; value: number | { min?: number; max?: number } }
  | { kind: 'statRating'; field: string; value: number }
  | { kind: 'appraisalStars'; value: number }
  | { kind: 'buddyLevel'; value: number }
  | { kind: 'megaLevel'; value: number }
  | { kind: 'raw'; value: string };

export interface PresetQueryRule {
  id: string;
  term: SearchTermData;
  negate: boolean;
}

export interface PresetQueryGroup {
  id: string;
  /** Rules within a group are ANDed together. */
  rules: PresetQueryRule[];
}

export interface PresetQuery {
  id: string;
  name: string;
  /** Groups are OR'd together. */
  groups: PresetQueryGroup[];
}
