// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import type { TraitCard } from './types';

// The six trait cards, in the order they're shown. On their own (no
// icons), so the mobile app can share the trait rules that use them.
export const TRAIT_CARDS: TraitCard[] = [
  'sharpshooter',
  'playmaker',
  'glass_cleaner',
  'pickpocket',
  'anchor',
  'bucket_getter',
];
