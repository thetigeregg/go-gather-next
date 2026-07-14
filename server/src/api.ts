import cors from '@fastify/cors';
import staticPlugin from '@fastify/static';
import Fastify from 'fastify';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { CatalogEntry, ImplicitlyExcludedSearchTerm } from '@go-gather/shared';
import { db } from './db.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

// Duplicated from sync.ts rather than imported: sync.ts is a standalone
// script whose main() runs immediately as a side effect of import (no
// export guard), so importing anything from it here would trigger a full
// sync pipeline run every time the API server starts.
const SYNC_OVERRIDES_PATH = join(__dirname, 'sync-overrides.json');

interface CatalogRow {
  id: string;
  dex_nr: number;
  generation: number;
  species_id: string;
  form_id: string;
  name: string;
  species_name: string;
  img_url: string;
  is_shiny: number;
  is_female: number;
  form: string | null;
  costume: string | null;
  region: string | null;
  primary_type: string;
  secondary_type: string | null;
  pokemon_class: string | null;
  is_base_form: number;
  pokedex_type: string;
  order: number;
}

interface ProgressRow {
  catalog_entry_id: string;
  caught: number;
  updated_at: string;
}

function catalogRowToEntry(row: CatalogRow) {
  return {
    id: row.id,
    dexNr: row.dex_nr,
    generation: row.generation,
    speciesId: row.species_id,
    formId: row.form_id,
    name: row.name,
    speciesName: row.species_name,
    imgUrl: row.img_url,
    isShiny: !!row.is_shiny,
    isFemale: !!row.is_female,
    form: row.form,
    costume: row.costume,
    region: row.region,
    primaryType: row.primary_type,
    secondaryType: row.secondary_type,
    pokemonClass: row.pokemon_class,
    isBaseForm: !!row.is_base_form,
    pokedexType: row.pokedex_type as CatalogEntry['pokedexType'],
    order: row.order,
  };
}

function progressRowToEntry(row: ProgressRow) {
  return {
    catalogEntryId: row.catalog_entry_id,
    caught: !!row.caught,
    updatedAt: row.updated_at,
  };
}

export function buildApp() {
  const app = Fastify({ logger: true });

  app.register(cors, {
    origin: ['http://localhost:4200'],
  });

  app.register(staticPlugin, {
    root: join(__dirname, '..', 'data', 'images'),
    prefix: '/images/',
  });

  app.get('/api/catalog', async () => {
    const rows = db.prepare('SELECT * FROM pokemon_catalog ORDER BY dex_nr, "order"').all() as CatalogRow[];
    return rows.map(catalogRowToEntry);
  });

  app.get('/api/progress', async () => {
    const rows = db.prepare('SELECT * FROM user_progress').all() as ProgressRow[];
    return rows.map(progressRowToEntry);
  });

  // Reads sync-overrides.json fresh on every request (small file, matches
  // sync.ts's own "re-read fresh every time" behavior) rather than caching
  // — so editing the file and refreshing the app picks up a change
  // immediately, no npm run sync or server restart needed.
  app.get('/api/search-config', async () => {
    const raw = await readFile(SYNC_OVERRIDES_PATH, 'utf-8');
    const overrides = JSON.parse(raw) as {
      implicitlyExcludedSearchTerms: ImplicitlyExcludedSearchTerm[];
      costumeGenderSearchStringsEnabled: boolean;
    };
    return {
      implicitlyExcludedSearchTerms: overrides.implicitlyExcludedSearchTerms,
      costumeGenderSearchStringsEnabled: overrides.costumeGenderSearchStringsEnabled,
    };
  });

  app.put<{ Params: { catalogEntryId: string }; Body: { caught: boolean } }>(
    '/api/progress/:catalogEntryId',
    async (request, reply) => {
      const { catalogEntryId } = request.params;
      const { caught } = request.body;

      if (typeof caught !== 'boolean') {
        return reply.status(400).send({ error: 'caught must be a boolean' });
      }

      const updatedAt = new Date().toISOString();

      db.prepare(
        `INSERT INTO user_progress (catalog_entry_id, caught, updated_at)
         VALUES (@catalogEntryId, @caught, @updatedAt)
         ON CONFLICT(catalog_entry_id) DO UPDATE SET
           caught = excluded.caught,
           updated_at = excluded.updated_at`
      ).run({ catalogEntryId, caught: caught ? 1 : 0, updatedAt });

      return { catalogEntryId, caught, updatedAt };
    }
  );

  // Bulk import for restoring a previously exported progress backup.
  // Replaces the whole table rather than merging, so an import always
  // leaves the app in exactly the state the backup file describes.
  app.put<{
    Body: { catalogEntryId: string; caught: boolean; updatedAt?: string }[];
  }>('/api/progress', async (request, reply) => {
    const rows = request.body;

    if (!Array.isArray(rows)) {
      return reply.status(400).send({ error: 'body must be an array of progress entries' });
    }

    for (const row of rows) {
      if (typeof row.catalogEntryId !== 'string' || typeof row.caught !== 'boolean') {
        return reply
          .status(400)
          .send({ error: 'each entry needs a string catalogEntryId and boolean caught' });
      }
    }

    const insert = db.prepare(
      `INSERT INTO user_progress (catalog_entry_id, caught, updated_at)
       VALUES (@catalogEntryId, @caught, @updatedAt)
       ON CONFLICT(catalog_entry_id) DO UPDATE SET
         caught = excluded.caught,
         updated_at = excluded.updated_at`
    );

    const replaceAll = db.transaction((entries: typeof rows) => {
      db.exec('DELETE FROM user_progress');
      for (const entry of entries) {
        insert.run({
          catalogEntryId: entry.catalogEntryId,
          caught: entry.caught ? 1 : 0,
          updatedAt: entry.updatedAt ?? new Date().toISOString(),
        });
      }
    });

    replaceAll(rows);

    return { imported: rows.length };
  });

  return app;
}
