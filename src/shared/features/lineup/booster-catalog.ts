// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import type { BoostCard } from './types';

export type BoosterEntry = {
  key: BoostCard;
  image: string;
  // Both resolved through the same useTranslations('TeamLineup') — full
  // key paths from that one namespace, same convention as
  // pitch-trait-catalog.ts's PitchTraitEntry.
  nameKey: string;
  descriptionKey: string;
  // What it does, as bullets under the description (BoosterDescription).
  detailKeys: string[];
  // The card art's accent — the active booster's frame around the pitch
  // (ActiveBoosterFrame), in every theme alike, like the art itself.
  color: string;
  // A one-line summary for that frame's tab ("Captain scores ×3").
  taglineKey: string;
};

function details(key: string, count: number): string[] {
  return Array.from(
    { length: count },
    (_, index) => `boostDetails.${key}.${index + 1}`,
  );
}

// The full set of season boosters — shared by BoosterRail (the box above
// the pitch) and BoosterInfoModal (the tabbed detail view opened from
// it), so the two never drift apart. Each image lives in
// public/boosters/shapes/*.png.
export const BOOSTER_CATALOG: BoosterEntry[] = [
  {
    key: '50',
    image: '/boosters/shapes/boost_50.png',
    nameKey: 'boostCards.50',
    descriptionKey: 'boostDescriptions.50',
    detailKeys: details('50', 2),
    color: '#f2c94c',
    taglineKey: 'boostTaglines.50',
  },
  {
    key: '100',
    image: '/boosters/shapes/boost_100.png',
    nameKey: 'boostCards.100',
    descriptionKey: 'boostDescriptions.100',
    detailKeys: details('100', 2),
    color: '#ff7f50',
    taglineKey: 'boostTaglines.100',
  },
  {
    key: 'bench_boost',
    image: '/boosters/shapes/bench_boost.png',
    nameKey: 'boostCards.bench_boost',
    descriptionKey: 'boostDescriptions.bench_boost',
    detailKeys: details('bench_boost', 2),
    color: '#7ee08a',
    taglineKey: 'boostTaglines.bench_boost',
  },
  {
    key: 'triple_captain',
    image: '/boosters/shapes/triple_captain.png',
    nameKey: 'boostCards.triple_captain',
    descriptionKey: 'boostDescriptions.triple_captain',
    detailKeys: details('triple_captain', 1),
    color: '#b79cff',
    taglineKey: 'boostTaglines.triple_captain',
  },
  {
    key: 'extra_captain',
    image: '/boosters/shapes/extra_captain.png',
    nameKey: 'boostCards.extra_captain',
    descriptionKey: 'boostDescriptions.extra_captain',
    detailKeys: details('extra_captain', 2),
    color: '#5fdcbc',
    taglineKey: 'boostTaglines.extra_captain',
  },
  {
    key: 'shield',
    image: '/boosters/shapes/shield.png',
    nameKey: 'boostCards.shield',
    descriptionKey: 'boostDescriptions.shield',
    detailKeys: details('shield', 2),
    color: '#8fb0e6',
    taglineKey: 'boostTaglines.shield',
  },
  {
    key: 'unlimited_transfers',
    image: '/boosters/shapes/unlimited_transfers.png',
    nameKey: 'boostCards.unlimited_transfers',
    descriptionKey: 'boostDescriptions.unlimited_transfers',
    detailKeys: details('unlimited_transfers', 2),
    color: '#ff8cc8',
    taglineKey: 'boostTaglines.unlimited_transfers',
  },
  {
    key: 'mastermind',
    image: '/boosters/shapes/mastermind.png',
    nameKey: 'boostCards.mastermind',
    descriptionKey: 'boostDescriptions.mastermind',
    detailKeys: details('mastermind', 2),
    color: '#6cc8ff',
    taglineKey: 'boostTaglines.mastermind',
  },
];

/**
 * The boosters a team can play: Mastermind doubles the coach's points,
 * so it's left out for formats without a coach (draft/auction).
 */
export function boostersFor(hasCoach: boolean): BoosterEntry[] {
  return hasCoach
    ? BOOSTER_CATALOG
    : BOOSTER_CATALOG.filter((entry) => entry.key !== 'mastermind');
}

/** The catalog entry for `card`. */
export function boosterEntry(card: BoostCard): BoosterEntry | undefined {
  return BOOSTER_CATALOG.find((entry) => entry.key === card);
}
