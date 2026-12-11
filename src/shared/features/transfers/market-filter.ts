// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import { MAX_PRICE } from '@/shared/features/players/credits';
import type { PlayerSort } from '@/shared/features/players/types';
import type { MarketPlayer } from './types';

export type MarketFilter = {
  maxPrice: number;
  // A EuroLeague club's id, or null for every club.
  clubId: number | null;
  sortBy: PlayerSort;
  // Just the free ones, leaving out those another team has.
  freeOnly: boolean;
};

export const DEFAULT_MARKET_FILTER: MarketFilter = {
  maxPrice: MAX_PRICE,
  clubId: null,
  sortBy: 'price',
  freeOnly: false,
};

// The last 5 games' average, as the API's 'form' sort takes it.
function formOf(player: MarketPlayer): number | null {
  const form = player.form ?? [];
  return form.length === 0
    ? null
    : form.reduce((sum, points) => sum + points, 0) / form.length;
}

function valueOf(player: MarketPlayer): number | null {
  return player.avg_fpt != null && player.price
    ? player.avg_fpt / player.price
    : null;
}

const SORT_KEY: Record<PlayerSort, (player: MarketPlayer) => number | null> = {
  price: (player) => player.price,
  price_asc: (player) => (player.price === null ? null : -player.price),
  avg_fpt: (player) => player.avg_fpt ?? null,
  form: formOf,
  popularity: (player) => player.popularity ?? null,
  value: valueOf,
};

/**
 * The transfer market's free players, filtered and sorted as the players
 * list's filters do (the API's PlayerSearchService), but here, on the
 * whole list the market sends at once. Highest first; a player without
 * the number goes last; a tie keeps the list's own order (dearest first).
 */
export function filterMarketPlayers(
  players: MarketPlayer[],
  { maxPrice, clubId, sortBy, freeOnly }: MarketFilter,
): MarketPlayer[] {
  const key = SORT_KEY[sortBy];
  return players
    .filter(
      (player) =>
        (maxPrice >= MAX_PRICE || (player.price ?? 0) <= maxPrice) &&
        (clubId === null || player.euroleague_team.id === clubId) &&
        (!freeOnly || !player.owner),
    )
    .map((player, index) => ({ player, index, key: key(player) }))
    .sort((a, b) => {
      if (a.key === b.key) return a.index - b.index;
      if (a.key === null) return 1;
      if (b.key === null) return -1;
      return b.key - a.key;
    })
    .map(({ player }) => player);
}

/** The clubs among `players`, by name, for the club filter. */
export function marketClubs(
  players: MarketPlayer[],
): MarketPlayer['euroleague_team'][] {
  const clubs = new Map(
    players.map((player) => [
      player.euroleague_team.id,
      player.euroleague_team,
    ]),
  );
  return [...clubs.values()].sort((a, b) => a.name.localeCompare(b.name));
}
