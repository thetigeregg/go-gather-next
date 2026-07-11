import { mkdir, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { db, initSchema } from './db.js';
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

async function fetchPokedex(): Promise<RawPokemon[]> {
  const response = await fetch(POKEDEX_URL);
  if (!response.ok) {
    throw new Error(`Failed to fetch pokedex.json: ${response.status} ${response.statusText}`);
  }
  const pokedex = (await response.json()) as RawPokemon[];
  return patchMissingAssetLinks(pokedex);
}

function imageFilename(imgUrl: string): string {
  return imgUrl.split('/').pop()!;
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
