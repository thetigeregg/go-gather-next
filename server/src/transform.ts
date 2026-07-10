import type { CatalogEntry, PokemonClass, Region } from '@go-gather/shared';

export interface RawNames {
  English: string;
  [language: string]: string | undefined;
}

export interface RawType {
  type: string;
}

export interface RawAssets {
  image: string;
  shinyImage: string;
}

export interface RawAssetForm {
  image: string;
  shinyImage: string;
  form: string | null;
  costume: string | null;
  isFemale: boolean;
}

export interface RawPokemon {
  id: string;
  formId: string;
  dexNr: number;
  generation: number;
  names: RawNames;
  primaryType: RawType;
  secondaryType: RawType | null;
  pokemonClass: PokemonClass | null;
  assets: RawAssets | null;
  assetForms: RawAssetForm[];
  regionForms: Record<string, RawRegionPokemon>;
}

export interface RawRegionPokemon {
  id: string;
  formId: string;
  dexNr: number;
  generation: number;
  names: RawNames;
  primaryType: RawType;
  secondaryType: RawType | null;
  pokemonClass: PokemonClass | null;
  assets: RawAssets | null;
  regionForms: Record<string, RawRegionPokemon>;
}

/**
 * The pokemon-go-api region form keys look like "VULPIX_ALOLA",
 * "GROWLITHE_HISUIAN", "DARMANITAN_GALARIAN_STANDARD". The spelling of the
 * region segment is inconsistent (ALOLA vs GALARIAN vs HISUIAN vs PALDEA),
 * so matching a fixed suffix list against `formId` (as an earlier version of
 * this function did) silently misses forms like "HISUIAN" that don't match
 * the suffix "HISUI". Matching against these known region tokens anywhere in
 * the id is resilient to the inconsistent spelling.
 */
const REGION_TOKENS: [token: string, region: Region][] = [
  ['ALOLA', 'alola' as Region],
  ['GALARIAN', 'galar' as Region],
  ['GALAR', 'galar' as Region],
  ['HISUIAN', 'hisui' as Region],
  ['HISUI', 'hisui' as Region],
  ['PALDEA', 'paldea' as Region],
];

export function regionFromFormId(formId: string): Region | null {
  const match = REGION_TOKENS.find(([token]) => formId.includes(token));
  return match ? match[1] : null;
}

export function buildCatalogId(params: {
  dexNr: number;
  formId: string;
  form: string | null;
  costume: string | null;
  isFemale: boolean;
  isShiny: boolean;
}): string {
  const { dexNr, formId, form, costume, isFemale, isShiny } = params;
  const genderPart = isFemale ? 'f' : 'm';
  const shinyPart = isShiny ? 'shiny' : 'normal';
  // `formId` alone identifies the species/region variant (e.g. VULPIX_ALOLA)
  // but not the assetForms-level `form` (e.g. FALL_2019, GIGANTAMAX) or
  // `costume` (e.g. HOLIDAY_2016) layered on top of it — both must be part
  // of the id or distinct cosmetic variants collide onto the same row.
  return `${dexNr}-${formId}-${form ?? 'none'}-${costume ?? 'none'}-${genderPart}-${shinyPart}`;
}

function baseFields(
  pokemon: RawPokemon | RawRegionPokemon,
  speciesName: string
): Pick<
  CatalogEntry,
  | 'dexNr'
  | 'generation'
  | 'speciesId'
  | 'formId'
  | 'speciesName'
  | 'primaryType'
  | 'secondaryType'
  | 'pokemonClass'
> {
  return {
    dexNr: pokemon.dexNr,
    generation: pokemon.generation,
    speciesId: pokemon.id,
    formId: pokemon.formId,
    speciesName,
    primaryType: pokemon.primaryType.type,
    secondaryType: pokemon.secondaryType?.type ?? null,
    pokemonClass: pokemon.pokemonClass,
  };
}

/**
 * Turns one image/shinyImage pair into up to two catalog rows (normal +
 * shiny). pokemon-go-api never publishes a shinyImage without a matching
 * normal image for a given form, and every asset entry observed in the
 * live payload has both fields populated together, so this always yields
 * a pair rather than needing to guess "shiny released" from a placeholder
 * sprite.
 */
function assetToEntries(
  base: Omit<
    CatalogEntry,
    'id' | 'imgUrl' | 'isShiny' | 'isFemale' | 'order'
  >,
  assets: RawAssets,
  isFemale: boolean,
  startOrder: number
): CatalogEntry[] {
  const entries: CatalogEntry[] = [];

  entries.push({
    ...base,
    id: buildCatalogId({
      dexNr: base.dexNr,
      formId: base.formId,
      form: base.form,
      costume: base.costume,
      isFemale,
      isShiny: false,
    }),
    imgUrl: assets.image,
    isShiny: false,
    isFemale,
    order: startOrder,
  });

  if (assets.shinyImage) {
    entries.push({
      ...base,
      id: buildCatalogId({
        dexNr: base.dexNr,
        formId: base.formId,
        form: base.form,
        costume: base.costume,
        isFemale,
        isShiny: true,
      }),
      imgUrl: assets.shinyImage,
      isShiny: true,
      isFemale,
      order: startOrder + 1,
    });
  }

  return entries;
}

function assetFormToEntries(
  pokemon: RawPokemon,
  speciesName: string,
  region: Region | null,
  assetForm: RawAssetForm,
  startOrder: number
): CatalogEntry[] {
  const displayName = formDisplayName(speciesName, assetForm.form, assetForm.costume);

  const base = {
    ...baseFields(pokemon, speciesName),
    name: displayName,
    region,
    form: assetForm.form,
    costume: assetForm.costume,
    isBaseForm: false,
  };

  return assetToEntries(
    base,
    { image: assetForm.image, shinyImage: assetForm.shinyImage },
    assetForm.isFemale,
    startOrder
  );
}

function formDisplayName(
  speciesName: string,
  form: string | null,
  costume: string | null
): string {
  const suffix = form ?? costume;
  if (!suffix) {
    return speciesName;
  }
  const readable = suffix
    .toLowerCase()
    .split('_')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
  return `${speciesName} (${readable})`;
}

/**
 * Flattens one top-level Pokemon entry (species-level, generation N) into
 * its base-form rows and its assetForms rows. Region forms are handled
 * separately by `regionPokemonToEntries` because RegionPokemon carries no
 * `assetForms` of its own in the pokemon-go-api schema (confirmed against
 * live payload: regional variants only ever expose `assets` + nested
 * `regionForms`, never `assetForms`).
 */
export function pokemonToEntries(pokemon: RawPokemon): CatalogEntry[] {
  const speciesName = pokemon.names.English;
  const entries: CatalogEntry[] = [];
  let order = 0;

  if (pokemon.assets) {
    const base = {
      ...baseFields(pokemon, speciesName),
      name: speciesName,
      region: null,
      form: null,
      costume: null,
      isBaseForm: true,
    };
    entries.push(...assetToEntries(base, pokemon.assets, false, order));
    order += 2;
  }

  for (const assetForm of pokemon.assetForms) {
    // Some species list a male assetForms entry with no form/costume that
    // is byte-for-byte the same variant as the top-level `assets` (e.g.
    // Bulbasaur's assetForms includes a plain entry duplicating pm1.icon.png).
    // It carries no information the base-form row doesn't already have, so
    // skip it to avoid a duplicate catalog id.
    const isRedundantWithBaseForm =
      !assetForm.form && !assetForm.costume && !assetForm.isFemale;
    if (isRedundantWithBaseForm) {
      continue;
    }

    // A large number of species (Vulpix, Raichu, Meowth, Growlithe, Tauros,
    // Darmanitan, ...) also list their regional variant(s) as a plain `form`
    // here (e.g. form: "ALOLA", "HISUIAN", "GALARIAN_ZEN") pointing at the
    // same sprite already covered, with correct region metadata (own
    // dexNr/types/stats), by `regionForms`. Detect this by checking whether
    // any `regionForms` key for this species actually starts with this
    // assetForm's `form` value, rather than merely "looks region-like" —
    // a small number of forms (e.g. Hisuian Sliggoo/Goodra) share a
    // region-sounding name but have NO corresponding `regionForms` entry,
    // making the assetForms copy the only real row for that variant.
    const isShadowedByRegionForm =
      !!assetForm.form &&
      Object.keys(pokemon.regionForms).some(key => key.startsWith(`${pokemon.id}_${assetForm.form}`));
    if (isShadowedByRegionForm) {
      continue;
    }

    const formEntries = assetFormToEntries(pokemon, speciesName, null, assetForm, order);
    entries.push(...formEntries);
    order += formEntries.length;
  }

  for (const regionForm of Object.values(pokemon.regionForms)) {
    const regionEntries = regionPokemonToEntries(regionForm, order);
    entries.push(...regionEntries);
    order += regionEntries.length;
  }

  return entries;
}

/**
 * Regional variants recurse (a region form can itself list further
 * regionForms, per the OpenAPI schema), so this walks that structure
 * rather than assuming a single level of nesting.
 */
export function regionPokemonToEntries(
  regionPokemon: RawRegionPokemon,
  startOrder = 0
): CatalogEntry[] {
  const speciesName = regionPokemon.names.English;
  const region = regionFromFormId(regionPokemon.formId);
  const entries: CatalogEntry[] = [];
  let order = startOrder;

  if (regionPokemon.assets) {
    const base = {
      ...baseFields(regionPokemon, speciesName),
      name: speciesName,
      region,
      form: null,
      costume: null,
      isBaseForm: true,
    };
    const assetEntries = assetToEntries(base, regionPokemon.assets, false, order);
    entries.push(...assetEntries);
    order += assetEntries.length;
  }

  for (const nestedRegionForm of Object.values(regionPokemon.regionForms)) {
    const nestedEntries = regionPokemonToEntries(nestedRegionForm, order);
    entries.push(...nestedEntries);
    order += nestedEntries.length;
  }

  return entries;
}

export function pokedexToEntries(pokedex: RawPokemon[]): CatalogEntry[] {
  return pokedex.flatMap(pokemonToEntries);
}
