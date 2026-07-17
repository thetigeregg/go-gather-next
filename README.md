# GO Gather

A personal Pokémon GO living-dex tracker. Mark Pokémon caught/uncaught across the Regular, Mega, Gigantamax, Dynamax, XXL, and XXS pokedexes, and generate ready-to-paste in-game search-bar strings for whatever you're still missing — including shiny, gender, regional-form, and costume variants.

## Tech stack

- **Frontend**: Angular 18 + PrimeNG
- **API server**: Fastify + better-sqlite3 (local SQLite, no external database)
- **Shared types**: a small `@go-gather/shared` workspace package with TypeScript models used by both sides

It's a plain npm-workspaces monorepo (no Nx/Lerna):

```
.
├── src/            # Angular app
├── server/         # Fastify API + sync script + local SQLite data
└── shared/         # Shared TypeScript models
```

## Prerequisites

- Node.js version pinned in [`.nvmrc`](.nvmrc) (`20.16`)

## Getting started

```bash
npm install

# One-time (rerun whenever you want fresh data): builds the local catalog
# and downloads sprite images. Nothing works until this has run at least
# once — server/data/ is gitignored and empty on a fresh clone.
npm run sync

# Runs the API (http://localhost:3000) and the Angular dev server
# (http://localhost:4200) together
npm run dev
```

`npm run dev` is `npm run api` (the Fastify server) + `npm run start` (`ng serve`) run concurrently — you can also run either one on its own.

### What `npm run sync` does

Fetches the current pokedex from [pokemon-go-api](https://github.com/pokemon-go-api/pokemon-go-api), patches known upstream data gaps (missing sprites, Gigantamax/Dynamax forms, region-form corrections, etc.) using backfills from [PokeAPI](https://pokeapi.co/) driven by the hand-edited [`server/src/sync-overrides.json`](server/src/sync-overrides.json), downloads every sprite into `server/data/images/`, and writes it all into a local SQLite catalog at `server/data/gogather.db`. Safe to rerun any time — see that file's own `_readme` field for details on each override list.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Run API + frontend together |
| `npm run api` | Run just the Fastify API server (with reload) |
| `npm start` | Run just the Angular dev server |
| `npm run sync` | Rebuild the local catalog/sprite cache |
| `npm run build` | Production build of the Angular app |
| `npm test` | Run unit tests |
| `npm run lint` | Lint the whole workspace |

## Scope

This is a local-only tool as-is: the frontend's API URL is hardcoded to `http://localhost:3000` ([`src/environments/environment.ts`](src/environments/environment.ts)) and there's no deployment configuration. All state (catalog, progress, settings) lives in the local SQLite file — export/import from the app's toolbar to back it up or move it between machines.

## License

[MIT](LICENSE)
