// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import type { TraitCard } from './types';

// The real icon artwork for each trait card (public/traits/*.png) — used
// by PitchTraitRail's on-pitch icon strip, TraitInfoModal's tabs, and a
// player's own mini trait badge (MiniTraitBadge, via PitchPlayerCard) —
// the same artwork everywhere a trait shows up.
export const TRAIT_CARD_IMAGES: Record<TraitCard, string> = {
  sharpshooter: '/traits/sniper.png',
  playmaker: '/traits/maestro-v2.png',
  glass_cleaner: '/traits/rebounder-v2.png',
  pickpocket: '/traits/pickpocket.png',
  anchor: '/traits/blocker-v2.png',
  bucket_getter: '/traits/finisher.png',
};

export const CAPTAIN_IMAGE = '/traits/captain.png';
