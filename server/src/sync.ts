import { mkdir, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { db, initSchema } from './db.js';
import { fetchPokeApiGigantamaxSprites, fetchPokeApiMegaSprites, fetchPokeApiSprites } from './pokeapi.js';
import { pokedexToEntries, type RawPokemon } from './transform.js';

const POKEDEX_URL = 'https://pokemon-go-api.github.io/pokemon-go-api/api/pokedex.json';

const __dirname = dirname(fileURLToPath(import.meta.url));
const IMAGES_DIR = join(__dirname, '..', 'data', 'images');
const IMAGE_CONCURRENCY = 16;

/**
 * pokemon-go-api leaves `assets: null` for these species even though real
 * sprite art exists in its own asset repo at the standard `pm{dexNr}.icon.png`
 * naming convention (confirmed by fetching the files directly) — an upstream
 * linking gap, not evidence the species is unreleased like the ~69 other
 * `assets: null` species genuinely are (those 404 at the same URL pattern).
 * Filled in here so the rest of the pipeline can treat them like any other
 * fully-described species, rather than special-casing them in transform.ts.
 */
const MISSING_ASSET_LINK_DEX_NUMBERS = new Set([807, 973]); // Zeraora, Flamigo

function assetUrlsForDexNumber(dexNr: number): { image: string; shinyImage: string } {
  const base = `https://raw.githubusercontent.com/pokemon-go-api/assets/main/Pokemon/pm${dexNr}`;
  return { image: `${base}.icon.png`, shinyImage: `${base}.s.icon.png` };
}

function patchMissingAssetLinks(pokedex: RawPokemon[]): RawPokemon[] {
  return pokedex.map(pokemon => {
    if (!MISSING_ASSET_LINK_DEX_NUMBERS.has(pokemon.dexNr) || pokemon.assets) {
      return pokemon;
    }
    return { ...pokemon, assets: assetUrlsForDexNumber(pokemon.dexNr) };
  });
}

/**
 * Species whose Gigantamax form has genuinely been released in Pokemon GO
 * but pokemon-go-api doesn't list it as an assetForms entry yet — a real
 * upstream data gap, same category as MISSING_ASSET_LINK_DEX_NUMBERS above,
 * confirmed case-by-case (NOT every species with a PokeAPI `-gmax` variety
 * belongs here: most Gigantamax forms from Sword/Shield were never added to
 * Pokemon GO at all, so blanket-backfilling every PokeAPI gmax variety would
 * fabricate catalog entries for forms that were never actually catchable).
 * Add to this set only for species you've confirmed were released in-game.
 */
const RELEASED_GIGANTAMAX_DEX_NUMBERS = new Set([52]); // Meowth

const GIGANTAMAX_FORM = 'GIGANTAMAX';

/**
 * Builds a synthetic assetForms entry from PokeAPI's `{species}-gmax`
 * variety sprite, shaped exactly like pokemon-go-api's own GIGANTAMAX
 * assetForms entries (see e.g. Venusaur's real one) so it flows through the
 * rest of the pipeline — including transform.ts's `pokedexType: 'max'`
 * derivation — with no special-casing needed downstream.
 */
async function backfillReleasedGigantamaxForms(pokedex: RawPokemon[]): Promise<RawPokemon[]> {
  const patched = [...pokedex];
  let patchedCount = 0;

  for (let index = 0; index < patched.length; index++) {
    const pokemon = patched[index];
    if (!RELEASED_GIGANTAMAX_DEX_NUMBERS.has(pokemon.dexNr)) {
      continue;
    }
    const alreadyHasGmax = pokemon.assetForms.some(af => af.form === GIGANTAMAX_FORM);
    if (alreadyHasGmax) {
      continue;
    }

    const sprites = await fetchPokeApiGigantamaxSprites(pokemon.names.English);
    if (!sprites) {
      continue;
    }

    patched[index] = {
      ...pokemon,
      assetForms: [
        ...pokemon.assetForms,
        {
          form: GIGANTAMAX_FORM,
          costume: null,
          isFemale: false,
          image: sprites.image,
          shinyImage: sprites.shinyImage,
        },
      ],
    };
    patchedCount++;
  }

  console.log(
    `PokeAPI Gigantamax backfill: ${patchedCount} of ${RELEASED_GIGANTAMAX_DEX_NUMBERS.size} species patched.`
  );

  return patched;
}

const POKEAPI_BACKFILL_CONCURRENCY = 8;

/**
 * pokemon-go-api hasn't caught up on asset links for some species at all
 * (unlike the two above, which are known linking bugs — real GO sprite art
 * exists, pokemon-go-api just doesn't reference it). Rather than treating
 * "no assets in pokemon-go-api" as "doesn't exist in Pokemon GO," this
 * backfills a base sprite from PokeAPI for species still missing assets
 * after the patch above — but only base species, since PokeAPI has no
 * representation of GO-exclusive costumes/forms (assetForms/regionForms/
 * megaEvolutions gaps are unaffected by this). Runs once per sync, never as
 * a live per-request call, matching PokeAPI's own fair-use expectation to
 * avoid hammering their API — a pokemon-go-api sprite naturally supersedes
 * this the moment it's added, since this only ever fills in still-null
 * `assets`.
 *
 * Only applies to species with ZERO assetForms/regionForms — species like
 * Unown/Burmy/Wormadam have `assets: null` but list only named forms (no
 * real "plain" catchable version exists in Pokemon GO at all), and
 * transform.ts's `findBaseFormDuplicate` dedup logic (which normally
 * detects "this base sprite is just a copy of one specific named form" by
 * comparing image URLs) can never match a PokeAPI-sourced sprite against
 * any of pokemon-go-api's own assetForms URLs — so backfilling assets for
 * these species produced a spurious extra base-form row that isn't
 * actually catchable in-game. Restricting to species with no assetForms/
 * regionForms at all (Flittle, Rabsca, Espathra, Cramorant, ...) sidesteps
 * this entirely, since there's no named-form duplicate to conflict with.
 */
async function backfillMissingAssetsFromPokeApi(pokedex: RawPokemon[]): Promise<RawPokemon[]> {
  const patched = [...pokedex];
  const missingIndexes = patched
    .map((pokemon, index) =>
      pokemon.assets ||
      pokemon.assetForms.length > 0 ||
      Object.keys(pokemon.regionForms).length > 0
        ? -1
        : index
    )
    .filter(index => index !== -1);

  let patchedCount = 0;
  let cursor = 0;

  async function worker(): Promise<void> {
    while (cursor < missingIndexes.length) {
      const index = missingIndexes[cursor++];
      const pokemon = patched[index];
      const sprites = await fetchPokeApiSprites(pokemon.dexNr);
      if (sprites) {
        patched[index] = { ...pokemon, assets: sprites };
        patchedCount++;
      }
    }
  }

  await Promise.all(
    Array.from({ length: POKEAPI_BACKFILL_CONCURRENCY }, worker)
  );

  console.log(
    `PokeAPI backfill: ${patchedCount} species patched, ${missingIndexes.length - patchedCount} still missing.`
  );

  return patched;
}

const MEGA_SUFFIXES = ['MEGA', 'MEGA_X', 'MEGA_Y'] as const;
type MegaSuffix = (typeof MEGA_SUFFIXES)[number];

function isMegaSuffix(value: string): value is MegaSuffix {
  return (MEGA_SUFFIXES as readonly string[]).includes(value);
}

/**
 * pokemon-go-api has no real art for most GO "Mega Evolutions" that were
 * never real mainline-game Mega Evolutions (Mega Raichu, Mega Dragonite,
 * Mega Mewtwo, ...) — `mega.assets` just falls back to the base species'
 * own sprite in those cases (confirmed: identical image URL to
 * `pokemon.assets`), which silently renders the mega card as a duplicate of
 * the base card instead of visually distinct art. Primal Kyogre/Groudon are
 * already excluded here: transform.ts's `matchingAssetForm` lookup already
 * finds their real art filed under `assetForms`, so `mega.assets` for those
 * two is never actually used downstream regardless of what this backfill
 * does.
 *
 * Falls back to PokeAPI's own mega "varieties" (see
 * fetchPokeApiMegaSprites) when a collision is found — PokeAPI does carry
 * real, visually distinct art for several of these (fan-game-derived
 * sprite set), which beats showing a duplicate of the base sprite. Runs
 * once per sync, same fair-use/caching rationale as
 * backfillMissingAssetsFromPokeApi above.
 */
async function backfillCollidingMegaSpritesFromPokeApi(
  pokedex: RawPokemon[]
): Promise<RawPokemon[]> {
  const patched = pokedex.map(pokemon => ({
    ...pokemon,
    megaEvolutions: { ...pokemon.megaEvolutions },
  }));

  interface Job {
    pokemonIndex: number;
    megaKey: string;
    speciesName: string;
    suffix: MegaSuffix;
  }

  const jobs: Job[] = [];
  patched.forEach((pokemon, pokemonIndex) => {
    if (!pokemon.assets) {
      return;
    }
    for (const [megaKey, mega] of Object.entries(pokemon.megaEvolutions ?? {})) {
      const suffix = megaKey.startsWith(`${pokemon.id}_`) ? megaKey.slice(pokemon.id.length + 1) : null;
      const isCollision =
        mega.assets.image === pokemon.assets.image ||
        mega.assets.shinyImage === pokemon.assets.shinyImage;
      if (suffix && isMegaSuffix(suffix) && isCollision) {
        jobs.push({ pokemonIndex, megaKey, speciesName: pokemon.names.English, suffix });
      }
    }
  });

  let patchedCount = 0;
  let cursor = 0;

  async function worker(): Promise<void> {
    while (cursor < jobs.length) {
      const job = jobs[cursor++];
      const sprites = await fetchPokeApiMegaSprites(job.speciesName, job.suffix);
      if (sprites) {
        const pokemon = patched[job.pokemonIndex];
        pokemon.megaEvolutions[job.megaKey] = {
          ...pokemon.megaEvolutions[job.megaKey],
          assets: sprites,
        };
        patchedCount++;
      }
    }
  }

  await Promise.all(Array.from({ length: POKEAPI_BACKFILL_CONCURRENCY }, worker));

  console.log(
    `PokeAPI mega backfill: ${patchedCount} mega sprites patched, ${jobs.length - patchedCount} still duplicating base sprite.`
  );

  return patched;
}

async function fetchPokedex(): Promise<RawPokemon[]> {
  const response = await fetch(POKEDEX_URL);
  if (!response.ok) {
    throw new Error(`Failed to fetch pokedex.json: ${response.status} ${response.statusText}`);
  }
  const pokedex = (await response.json()) as RawPokemon[];
  const linkPatched = patchMissingAssetLinks(pokedex);
  const assetsBackfilled = await backfillMissingAssetsFromPokeApi(linkPatched);
  const megasBackfilled = await backfillCollidingMegaSpritesFromPokeApi(assetsBackfilled);
  return backfillReleasedGigantamaxForms(megasBackfilled);
}

/**
 * pokemon-go-api's own sprite URLs are always uniquely named by filename
 * alone (shiny sprites get a `.s.` infix, e.g. `pm25.icon.png` vs
 * `pm25.s.icon.png`), but PokeAPI's Pokemon HOME sprite set instead puts
 * the shiny/non-shiny distinction in the DIRECTORY path — `.../home/955.png`
 * vs `.../home/shiny/955.png` both end in the bare filename `955.png`.
 * Taking just the last path segment collided these onto one local file,
 * silently overwriting one variant with the other (whichever synced last)
 * and leaving both the shiny and non-shiny catalog rows pointing at
 * whichever version won. Prefixing with `shiny-` when the URL's own path
 * says so keeps them as distinct local files.
 */
function imageFilename(imgUrl: string): string {
  const filename = imgUrl.split('/').pop()!;
  return imgUrl.includes('/shiny/') ? `shiny-${filename}` : filename;
}

async function fileExists(path: string): Promise<boolean> {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

/**
 * Sprites are immutable per filename (pokemon-go-api names each asset after
 * its form/costume/shiny combination, e.g. pm3.fMEGA.s.icon.png, rather than
 * reusing a filename across different art), so a file already on disk from a
 * previous sync never needs to be re-downloaded.
 */
async function downloadImages(imgUrls: readonly string[]): Promise<void> {
  await mkdir(IMAGES_DIR, { recursive: true });

  let downloaded = 0;
  let skipped = 0;

  let cursor = 0;
  async function worker(): Promise<void> {
    while (cursor < imgUrls.length) {
      const url = imgUrls[cursor++];
      const filename = imageFilename(url);
      const dest = join(IMAGES_DIR, filename);

      if (await fileExists(dest)) {
        skipped++;
        continue;
      }

      const response = await fetch(url);
      if (!response.ok) {
        console.warn(`Skipping image (${response.status}): ${url}`);
        continue;
      }
      await writeFile(dest, Buffer.from(await response.arrayBuffer()));
      downloaded++;
    }
  }

  await Promise.all(Array.from({ length: IMAGE_CONCURRENCY }, worker));
  console.log(`Sprites: ${downloaded} downloaded, ${skipped} already cached.`);
}

function upsertCatalog(entries: ReturnType<typeof pokedexToEntries>): void {
  const insert = db.prepare(`
    INSERT INTO pokemon_catalog (
      id, dex_nr, generation, species_id, form_id, name, species_name,
      img_url, is_shiny, is_female, form, costume, region,
      primary_type, secondary_type, pokemon_class, is_base_form, pokedex_type, "order"
    ) VALUES (
      @id, @dexNr, @generation, @speciesId, @formId, @name, @speciesName,
      @imgUrl, @isShiny, @isFemale, @form, @costume, @region,
      @primaryType, @secondaryType, @pokemonClass, @isBaseForm, @pokedexType, @order
    )
  `);

  const replaceAll = db.transaction((rows: typeof entries) => {
    db.exec('DELETE FROM pokemon_catalog');
    for (const row of rows) {
      insert.run({
        ...row,
        isShiny: row.isShiny ? 1 : 0,
        isFemale: row.isFemale ? 1 : 0,
        isBaseForm: row.isBaseForm ? 1 : 0,
      });
    }
  });

  replaceAll(entries);
}

async function main(): Promise<void> {
  initSchema();

  console.log('Fetching pokedex.json from pokemon-go-api...');
  const pokedex = await fetchPokedex();
  console.log(`Fetched ${pokedex.length} species entries.`);

  const entries = pokedexToEntries(pokedex);

  const uniqueImgUrls = [...new Set(entries.map(e => e.imgUrl))];
  console.log(`Downloading ${uniqueImgUrls.length} unique sprites...`);
  await downloadImages(uniqueImgUrls);

  const localizedEntries = entries.map(e => ({
    ...e,
    imgUrl: `/images/${imageFilename(e.imgUrl)}`,
  }));
  upsertCatalog(localizedEntries);

  console.log(
    `Synced ${entries.length} catalog entries from ${pokedex.length} species.`
  );
}

main().catch(err => {
  console.error('Sync failed:', err);
  process.exitCode = 1;
});
