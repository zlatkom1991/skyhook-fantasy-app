// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import type { TraitCard } from './types';

/**
 * What each unit of a trait card's category is worth to its holder — the
 * API's RoundScoringService::TRAIT_RATE: every steal or block 5, every
 * three 3, every assist 2.5, every rebound 2, every point 0.5.
 */
export const TRAIT_RATE: Record<TraitCard, number> = {
  sharpshooter: 3,
  playmaker: 2.5,
  glass_cleaner: 2,
  pickpocket: 5,
  anchor: 5,
  bucket_getter: 0.5,
};

// The box score column each card counts (RoundScoringService::TRAIT_CATEGORY_COLUMN).
export const TRAIT_COLUMN: Record<TraitCard, string> = {
  sharpshooter: 'three_pm',
  playmaker: 'assists',
  glass_cleaner: 'rebounds',
  pickpocket: 'steals',
  anchor: 'blocks',
  bucket_getter: 'points',
};
