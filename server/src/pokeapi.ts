const POKEAPI_BASE = 'https://pokeapi.co/api/v2/pokemon';

interface PokeApiSprites {
  front_default: string | null;
  front_shiny: string | null;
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
  if (!data.sprites.front_default) {
    return null;
  }

  return {
    image: data.sprites.front_default,
    shinyImage: data.sprites.front_shiny ?? data.sprites.front_default,
  };
}
