const POKEAPI_BASE = 'https://pokeapi.co/api/v2/pokemon';

interface PokeApiHomeSprites {
  front_default: string | null;
  front_shiny: string | null;
}

interface PokeApiSprites {
  front_default: string | null;
  front_shiny: string | null;
  other?: {
    home?: PokeApiHomeSprites;
  };
}

interface PokeApiPokemon {
  sprites: PokeApiSprites;
}

/**
 * PokeAPI only models mainline-game data, but for a BASE species (no
 * GO-exclusive form/costume) its own numeric id equals the National Dex
 * number directly, so a dex-number lookup needs no name normalization
 * (avoiding Ho-Oh/Mr. Mime/Farfetch'd-style hyphenation mismatches). Used
 * only to backfill species pokemon-go-api has no assets for at all —
 * PokeAPI has no representation of GO-exclusive costumes/forms, so this
 * can't help fill in a missing assetForm/regionForm/megaEvolution sprite,
 * only a fully-missing base species.
 *
 * Uses `sprites.other.home` (Pokemon HOME renders) rather than the default
 * flat pixel-art `front_default`/`front_shiny` — HOME's art is rendered
 * from the same 3D model style Pokemon GO's own sprites are derived from,
 * so it's a much closer visual match than the classic Gen 5-style sprites.
 * Falls back to the flat sprite if a species has no HOME render for some
 * reason (e.g. very old sprite-set gaps).
 *
 * Returns null if PokeAPI has no entry or no usable sprite for this dex
 * number (e.g. a very recent species neither source has yet).
 */
export async function fetchPokeApiSprites(
  dexNr: number
): Promise<{ image: string; shinyImage: string } | null> {
  const response = await fetch(`${POKEAPI_BASE}/${dexNr}`);
  if (!response.ok) {
    return null;
  }

  const data = (await response.json()) as PokeApiPokemon;
  const home = data.sprites.other?.home;
  const image = home?.front_default ?? data.sprites.front_default;
  const shinyImage = home?.front_shiny ?? data.sprites.front_shiny ?? image;

  if (!image) {
    return null;
  }

  return { image, shinyImage: shinyImage ?? image };
}
