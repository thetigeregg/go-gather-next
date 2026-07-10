import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dataDir = join(__dirname, '..', 'data');

if (!existsSync(dataDir)) {
  mkdirSync(dataDir, { recursive: true });
}

export const dbPath = join(dataDir, 'gogather.db');

export const db = new Database(dbPath);
db.pragma('journal_mode = WAL');

export function initSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS pokemon_catalog (
      id TEXT PRIMARY KEY,
      dex_nr INTEGER NOT NULL,
      generation INTEGER NOT NULL,
      species_id TEXT NOT NULL,
      form_id TEXT NOT NULL,
      name TEXT NOT NULL,
      species_name TEXT NOT NULL,
      img_url TEXT NOT NULL,
      is_shiny INTEGER NOT NULL,
      is_female INTEGER NOT NULL,
      form TEXT,
      costume TEXT,
      region TEXT,
      primary_type TEXT NOT NULL,
      secondary_type TEXT,
      pokemon_class TEXT,
      is_base_form INTEGER NOT NULL,
      pokedex_type TEXT NOT NULL DEFAULT 'regular',
      "order" INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_progress (
      catalog_entry_id TEXT PRIMARY KEY,
      caught INTEGER NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  // `CREATE TABLE IF NOT EXISTS` above is a no-op against a pre-existing
  // gogather.db from before `pokedex_type` was introduced, so add it here
  // if missing rather than requiring a manual DB reset.
  const columns = db.prepare(`PRAGMA table_info(pokemon_catalog)`).all() as { name: string }[];
  if (!columns.some(c => c.name === 'pokedex_type')) {
    db.exec(`ALTER TABLE pokemon_catalog ADD COLUMN pokedex_type TEXT NOT NULL DEFAULT 'regular'`);
  }
}
