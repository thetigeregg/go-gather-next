import { db, initSchema } from './db.js';
import { pokedexToEntries, type RawPokemon } from './transform.js';

const POKEDEX_URL = 'https://pokemon-go-api.github.io/pokemon-go-api/api/pokedex.json';

async function fetchPokedex(): Promise<RawPokemon[]> {
  const response = await fetch(POKEDEX_URL);
  if (!response.ok) {
    throw new Error(`Failed to fetch pokedex.json: ${response.status} ${response.statusText}`);
  }
  return (await response.json()) as RawPokemon[];
}

function upsertCatalog(entries: ReturnType<typeof pokedexToEntries>): void {
  const insert = db.prepare(`
    INSERT INTO pokemon_catalog (
      id, dex_nr, generation, species_id, form_id, name, species_name,
      img_url, is_shiny, is_female, form, costume, region,
      primary_type, secondary_type, pokemon_class, is_base_form, "order"
    ) VALUES (
      @id, @dexNr, @generation, @speciesId, @formId, @name, @speciesName,
      @imgUrl, @isShiny, @isFemale, @form, @costume, @region,
      @primaryType, @secondaryType, @pokemonClass, @isBaseForm, @order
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
  upsertCatalog(entries);

  console.log(
    `Synced ${entries.length} catalog entries from ${pokedex.length} species.`
  );
}

main().catch(err => {
  console.error('Sync failed:', err);
  process.exitCode = 1;
});
