// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import type { DuelDivision, DuelStake } from './types';

// As the API's DuelDivisions: where each division starts, and its
// season-end Swish. Legend is the top 100 with 2,500 or more.
export const DIVISIONS: {
  key: DuelDivision;
  from: number | null;
  reward: number;
}[] = [
  { key: 'bronze', from: 0, reward: 0 },
  { key: 'silver', from: 300, reward: 50 },
  { key: 'gold', from: 700, reward: 150 },
  { key: 'platinum', from: 1200, reward: 300 },
  { key: 'diamond', from: 1800, reward: 500 },
  { key: 'legend', from: null, reward: 1000 },
];

export const LEGEND_POINTS = 2500;

// Division points a result brings.
export const DUEL_POINTS = { win: 30, draw: 10, loss: 15 } as const;

export const STAKES: DuelStake[] = [0, 25, 50, 100];

/** A division's badge (public/divisions). */
export function divisionSrc(division: DuelDivision): string {
  return `/divisions/division-${division}.svg`;
}

/** Where the division after `points`' starts (Legend's bar past Diamond). */
export function divisionRange(index: number): {
  from: number;
  to: number | null;
} {
  const division = DIVISIONS[index];
  const next = DIVISIONS[index + 1];
  return {
    from: division.from ?? LEGEND_POINTS,
    // Diamond runs on (Legend is a top place, not a range).
    to: next?.from != null ? next.from - 1 : null,
  };
}
