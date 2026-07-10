import type { CatalogEntry, PokedexType, PokemonClass, Region } from '@go-gather/shared';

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

export interface RawMegaEvolution {
  id: string;
  names: RawNames;
  primaryType: RawType;
  secondaryType: RawType | null;
  assets: RawAssets;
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
  megaEvolutions: Record<string, RawMegaEvolution>;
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
  base: Omit<CatalogEntry, 'id' | 'imgUrl' | 'isShiny' | 'isFemale' | 'order'>,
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
  startOrder: number,
  genderedFormKeys: Set<string>,
  /** Overrides the generic "Species (Suffix)" naming with an API-provided
   * base name — used when this assetForm matches a `regionForms` entry
   * that only supplies the other gender, so both genders share one name. */
  baseNameOverride?: string
): CatalogEntry[] {
  const formKey = `${assetForm.form ?? ''}|${assetForm.costume ?? ''}`;
  const isGenderedForm = genderedFormKeys.has(formKey);
  const displayName = baseNameOverride
    ? isGenderedForm
      ? `${baseNameOverride} ${assetForm.isFemale ? '♀' : '♂'}`
      : baseNameOverride
    : formDisplayName(
        speciesName,
        assetForm.form,
        assetForm.costume,
        isGenderedForm,
        assetForm.isFemale
      );

  const base = {
    ...baseFields(pokemon, speciesName),
    name: displayName,
    region,
    form: assetForm.form,
    costume: assetForm.costume,
    isBaseForm: false,
    pokedexType: (assetForm.form === 'GIGANTAMAX' ? 'max' : 'regular') as PokedexType,
  };

  return assetToEntries(
    base,
    { image: assetForm.image, shinyImage: assetForm.shinyImage },
    assetForm.isFemale,
    startOrder
  );
}

/**
 * Mega Evolutions have no dexNr/generation of their own in pokemon-go-api —
 * they inherit the base species' identity. `assetForms` also lists a
 * duplicate MEGA/MEGA_X/MEGA_Y entry pointing at the same sprite (skipped in
 * `pokemonToEntries`), so `megaEvolutions` is the single source used here,
 * since it additionally carries the mega's own type/stats/name.
 */
function megaEvolutionToEntries(
  pokemon: RawPokemon,
  speciesName: string,
  mega: RawMegaEvolution,
  startOrder: number
): CatalogEntry[] {
  const base = {
    dexNr: pokemon.dexNr,
    generation: pokemon.generation,
    speciesId: pokemon.id,
    formId: mega.id,
    speciesName,
    name: mega.names.English,
    primaryType: mega.primaryType.type,
    secondaryType: mega.secondaryType?.type ?? null,
    pokemonClass: pokemon.pokemonClass,
    region: null,
    form: mega.id,
    costume: null,
    isBaseForm: false,
    pokedexType: 'mega' as PokedexType,
  };

  // For most unreleased-in-game Mega forms (Mega Raichu, Mega Dragonite,
  // Mega Mewtwo, ...), pokemon-go-api has no real art at all and
  // `mega.assets` just falls back to the base species sprite. Kyogre and
  // Groudon are the one exception: real Primal artwork exists, but it's
  // filed under `assetForms` (form: "PRIMAL") rather than reflected in
  // `megaEvolutions.assets` — using it here instead avoids a released,
  // visually distinct form being shown with the wrong (base) sprite.
  const formSuffix = mega.id.startsWith(`${pokemon.id}_`)
    ? mega.id.slice(pokemon.id.length + 1)
    : null;
  const matchingAssetForm = formSuffix
    ? pokemon.assetForms.find(af => af.form === formSuffix)
    : undefined;
  const assets = matchingAssetForm
    ? { image: matchingAssetForm.image, shinyImage: matchingAssetForm.shinyImage }
    : mega.assets;

  return assetToEntries(base, assets, false, startOrder);
}

function formDisplayName(
  speciesName: string,
  form: string | null,
  costume: string | null,
  isGenderedForm: boolean,
  isFemale: boolean
): string {
  const suffix = form ?? costume;
  const baseName = suffix
    ? `${speciesName} (${readableFormLabel(suffix)})`
    : speciesName;

  // Matches the previous (PokeAPI-based) app's convention: when a form comes
  // in both male and female sprites, every entry in that pair gets the
  // matching gender symbol appended — not just the female one — so male and
  // female look visually distinct even when they'd otherwise share a name.
  if (!isGenderedForm) {
    return baseName;
  }
  return `${baseName} ${isFemale ? '♀' : '♂'}`;
}

function readableFormLabel(suffix: string): string {
  return suffix
    .toLowerCase()
    .split('_')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * Returns the `form|costume` keys for which pokemon-go-api lists both a male
 * (isFemale: false) and female (isFemale: true) assetForms entry — e.g.
 * Politoed's plain form (form: null, costume: null) or Venusaur's "Jan 2020
 * Noevolve" costume both come in gendered pairs, while most other forms are
 * male-only. Only entries in these pairs need the gender symbol; entries for
 * a form/costume that only ever appears as one gender don't have anything to
 * visually disambiguate from.
 */
function findGenderedFormKeys(assetForms: RawAssetForm[]): Set<string> {
  const gendersByFormKey = new Map<string, Set<boolean>>();

  for (const assetForm of assetForms) {
    const key = `${assetForm.form ?? ''}|${assetForm.costume ?? ''}`;
    const genders = gendersByFormKey.get(key) ?? new Set<boolean>();
    genders.add(assetForm.isFemale);
    gendersByFormKey.set(key, genders);
  }

  return new Set(
    Array.from(gendersByFormKey.entries())
      .filter(([, genders]) => genders.size > 1)
      .map(([key]) => key)
  );
}

const PLAIN_FORM_KEY = '|';

/**
 * Groups assetForms entries by `(form, costume)`, preserving the order each
 * group first appears in, and orders each group's members male-first. A
 * plain `.sort()` can't achieve this: returning 0 for non-matching keys in a
 * comparator only means "don't swap this specific pair," it doesn't cluster
 * every occurrence of a key together across the whole array.
 *
 * The plain form's group is always forced first regardless of where it
 * first appears in the raw array: its male half never actually appears in
 * `assetForms` at all (it's redundant with `pokemon.assets`, filtered out
 * elsewhere, and always emitted first by `pokemonToEntries`), so grouping by
 * "first appearance" would otherwise place a plain-form-only female entry
 * wherever her single listing happens to fall — e.g. after Fashion and
 * Gigantamax for Butterfree — rather than paired with the male row that's
 * already guaranteed to render first.
 */
function groupAdjacentByFormAndGender(assetForms: RawAssetForm[]): RawAssetForm[] {
  const groups = new Map<string, RawAssetForm[]>();

  for (const assetForm of assetForms) {
    const key = `${assetForm.form ?? ''}|${assetForm.costume ?? ''}`;
    const group = groups.get(key) ?? [];
    group.push(assetForm);
    groups.set(key, group);
  }

  const orderedKeys = Array.from(groups.keys()).sort((a, b) => {
    if (a === PLAIN_FORM_KEY) {
      return -1;
    }
    if (b === PLAIN_FORM_KEY) {
      return 1;
    }
    return 0;
  });

  return orderedKeys.flatMap(key =>
    [...groups.get(key)!].sort((a, b) => Number(a.isFemale) - Number(b.isFemale))
  );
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
  const genderedFormKeys = findGenderedFormKeys(pokemon.assetForms);
  // The set of assetForms `form` values that megaEvolutionToEntries below
  // will actually consume as its sprite source (its own suffix-matching
  // logic mirrored here) — these must be shadowed from the regular dex,
  // otherwise Kyogre/Groudon's real Primal art (filed under `assetForms`
  // rather than reflected correctly in `megaEvolutions.assets`) would
  // produce both a "mega" row (using the borrowed sprite) and a leftover
  // "regular" row for the same assetForm.
  const megaEvolutionFormSuffixes = new Set(
    Object.keys(pokemon.megaEvolutions ?? {})
      .filter(megaId => megaId.startsWith(`${pokemon.id}_`))
      .map(megaId => megaId.slice(pokemon.id.length + 1))
  );
  let order = 0;

  if (pokemon.assets) {
    // The plain-form male sprite lives on `pokemon.assets` directly rather
    // than as an assetForms entry (see isRedundantWithBaseForm below); its
    // female counterpart, when it exists, arrives as a separate `form: null,
    // costume: null, isFemale: true` assetForms entry named via
    // `assetFormToEntries`. Both need the gender symbol when paired.
    const isPlainFormGendered = genderedFormKeys.has('|');
    const base = {
      ...baseFields(pokemon, speciesName),
      name: formDisplayName(speciesName, null, null, isPlainFormGendered, false),
      region: null,
      form: null,
      costume: null,
      isBaseForm: true,
      pokedexType: 'regular' as PokedexType,
    };
    entries.push(...assetToEntries(base, pokemon.assets, false, order));
    order += 2;
  }

  // pokemon-go-api lists all male assetForms entries before any female ones
  // (confirmed against live data: Butterfree's plain male/female pair end up
  // 8 slots apart, not adjacent), rather than grouping each form/costume's
  // genders together. Grouping by `(form, costume)` — in order of each
  // group's first appearance — and sorting each group's members male-first
  // puts every gendered pair back-to-back while preserving the API's
  // original relative ordering between different forms/costumes.
  const orderedAssetForms = groupAdjacentByFormAndGender(pokemon.assetForms);

  for (const assetForm of orderedAssetForms) {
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
    //
    // `regionForms` only ever carries a single (male) sprite per variant —
    // it has no `assetForms`/`isFemale` field of its own (see
    // RawRegionPokemon) — so only the matching MALE assetForms entry is
    // truly redundant with it. A species like Sneasel (dex 215) lists both
    // a male AND female HISUIAN assetForm; shadowing both (as an earlier
    // version of this check did, by ignoring isFemale) silently dropped the
    // female Hisuian Sneasel entirely, since nothing else ever emits her.
    const isShadowedByRegionForm =
      !!assetForm.form &&
      !assetForm.isFemale &&
      Object.keys(pokemon.regionForms).some(key => key.startsWith(`${pokemon.id}_${assetForm.form}`));
    if (isShadowedByRegionForm) {
      continue;
    }

    // `assetForms` also lists entries that duplicate a `megaEvolutions`
    // entry one-for-one — Mega Venusaur's "MEGA", but also Primal
    // Kyogre/Groudon's "PRIMAL" (megaEvolutionToEntries borrows this
    // assetForm's sprite as its own, since `megaEvolutions.assets` for
    // those two is a data gap pointing at the plain base sprite instead of
    // real Primal art). Matched by `form` value against each mega's own
    // suffix (mirroring megaEvolutionToEntries' lookup) rather than a fixed
    // name pattern, since a species like Mewtwo has an unrelated "A" Armor
    // form that must NOT be treated as a mega duplicate.
    const isShadowedByMegaEvolution = !!assetForm.form && megaEvolutionFormSuffixes.has(assetForm.form);
    if (isShadowedByMegaEvolution) {
      continue;
    }

    // A female assetForm can share a `form` with a `regionForms` entry
    // without being shadowed by it (see isShadowedByRegionForm above, which
    // only shadows the male half) — e.g. Sneasel's female HISUIAN. Tag her
    // with the same region and a name built from the male region form's
    // API-provided name (rather than the generic "Species (Suffix)" pattern
    // `formDisplayName` falls back to) so both genders read consistently as
    // "Hisuian Sneasel", not a "Sneasel (Hisuian)"/"Hisuian Sneasel" mismatch.
    const matchingRegionForm = Object.entries(pokemon.regionForms).find(([key]) =>
      key.startsWith(`${pokemon.id}_${assetForm.form}`)
    )?.[1];
    const formEntries = assetFormToEntries(
      pokemon,
      speciesName,
      matchingRegionForm ? regionFromFormId(matchingRegionForm.formId) : null,
      assetForm,
      order,
      genderedFormKeys,
      matchingRegionForm?.names.English
    );
    entries.push(...formEntries);
    order += formEntries.length;
  }

  for (const regionForm of Object.values(pokemon.regionForms)) {
    const regionEntries = regionPokemonToEntries(regionForm, order, pokemon.id, genderedFormKeys);
    entries.push(...regionEntries);
    order += regionEntries.length;
  }

  for (const mega of Object.values(pokemon.megaEvolutions ?? {})) {
    const megaEntries = megaEvolutionToEntries(pokemon, speciesName, mega, order);
    entries.push(...megaEntries);
    order += megaEntries.length;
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
  startOrder = 0,
  /** The root species id and its gendered-form-key set, used only to detect
   * whether this region form has a female counterpart hiding in the root
   * species' assetForms (see Sneasel/HISUIAN in pokemonToEntries) — if so,
   * this male row gets the ♂ symbol so it doesn't look unmarked next to her. */
  rootSpeciesId?: string,
  genderedFormKeys?: Set<string>
): CatalogEntry[] {
  const speciesName = regionPokemon.names.English;
  const region = regionFromFormId(regionPokemon.formId);
  const entries: CatalogEntry[] = [];
  let order = startOrder;

  if (regionPokemon.assets) {
    const regionSuffix = rootSpeciesId ? regionPokemon.formId.replace(`${rootSpeciesId}_`, '') : null;
    const isGenderedForm = !!regionSuffix && !!genderedFormKeys?.has(`${regionSuffix}|`);
    // "_S" region forms are pokemon-go-api's modeling of Apex Shadow
    // Pokemon — a small set of Legendary raid bosses (Raikou/Entei/Suicune/
    // Unown/Lugia/Ho-Oh/Latias/Latios) with a stronger, permanent Shadow
    // form distinct from ordinary Shadow Pokemon (which this app doesn't
    // track at all and aren't modeled this way in the source data). These
    // are real, separately-catchable variants worth tracking even where
    // pokemon-go-api hasn't published unique art for them yet.
    const isApexShadowForm = regionPokemon.formId.endsWith('_S');
    const displayName = isApexShadowForm ? `Apex Shadow ${speciesName}` : speciesName;
    const base = {
      ...baseFields(regionPokemon, speciesName),
      name: isGenderedForm ? `${displayName} ♂` : displayName,
      region,
      form: null,
      costume: null,
      isBaseForm: true,
      pokedexType: 'regular' as PokedexType,
    };
    const assetEntries = assetToEntries(base, regionPokemon.assets, false, order);
    entries.push(...assetEntries);
    order += assetEntries.length;
  }

  for (const nestedRegionForm of Object.values(regionPokemon.regionForms)) {
    const nestedEntries = regionPokemonToEntries(
      nestedRegionForm,
      order,
      rootSpeciesId,
      genderedFormKeys
    );
    entries.push(...nestedEntries);
    order += nestedEntries.length;
  }

  return entries;
}

export function pokedexToEntries(pokedex: RawPokemon[]): CatalogEntry[] {
  return pokedex.flatMap(pokemonToEntries);
}
