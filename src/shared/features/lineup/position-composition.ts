// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import type { PlayerPosition } from '@/shared/features/players/types';

/**
 * Fits players who may cover two positions into position counts (the
 * roster's 4 guards / 4 forwards / 2 centers) — the same rule as the
 * API's PositionComposition. Each entry is the positions one player can
 * be counted as; every way of counting the two-position players is
 * tried (a handful per roster, so at most a few hundred combinations)
 * and the one overshooting the counts the least wins.
 */
export function bestPositionCounts(
  players: PlayerPosition[][],
  required: Record<PlayerPosition, number>,
): Record<PlayerPosition, number> {
  const fixed: Record<PlayerPosition, number> = {
    guard: 0,
    forward: 0,
    center: 0,
  };
  const flexible: PlayerPosition[][] = [];

  for (const positions of players) {
    const unique = [...new Set(positions)];
    if (unique.length === 1) fixed[unique[0]] += 1;
    else if (unique.length > 1) flexible.push(unique);
  }

  let best = fixed;
  let bestOverflow = Number.POSITIVE_INFINITY;

  for (const choice of choices(flexible)) {
    const counts = { ...fixed };
    for (const position of choice) counts[position] += 1;

    const overflow = (Object.keys(required) as PlayerPosition[]).reduce(
      (sum, position) =>
        sum + Math.max(0, counts[position] - required[position]),
      0,
    );

    if (overflow < bestOverflow) {
      best = counts;
      bestOverflow = overflow;
    }
  }

  return best;
}

/** Whether the players fit without exceeding any position's count. */
export function fitsPositionCounts(
  players: PlayerPosition[][],
  required: Record<PlayerPosition, number>,
): boolean {
  const counts = bestPositionCounts(players, required);
  return (Object.keys(required) as PlayerPosition[]).every(
    (position) => counts[position] <= required[position],
  );
}

function* choices(flexible: PlayerPosition[][]): Generator<PlayerPosition[]> {
  if (flexible.length === 0) {
    yield [];
    return;
  }

  const [first, ...rest] = flexible;
  for (const tail of choices(rest)) {
    for (const position of first) yield [position, ...tail];
  }
}
