// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import { TRAIT_CARDS } from './trait-cards';
import { CAPTAIN_IMAGE, TRAIT_CARD_IMAGES } from './trait-card-images';
import type { BoostCard, TraitCard } from './types';

// 'extra_captain' only while the Extra Captain booster is active.
export type PitchTraitKey = 'captain' | 'extra_captain' | TraitCard;

export type PitchTraitEntry = {
  key: PitchTraitKey;
  image: string;
  // Both resolved through the same useTranslations('TeamLineup') — full
  // key paths from that one namespace, rather than juggling a second
  // namespaced translator for descriptions.
  nameKey: string;
  descriptionKey: string;
  // Its accent, taken from its art: the bar beside it in the trait box
  // once someone holds it.
  color: string;
};

const TRAIT_COLORS: Record<TraitCard, string> = {
  sharpshooter: '#7fb98a',
  playmaker: '#d6c78f',
  glass_cleaner: '#a9bde0',
  pickpocket: '#e08f86',
  anchor: '#bba6e8',
  bucket_getter: '#c98c5a',
};

// The full catalog — captain plus all 6 trait cards — shared by
// PitchTraitRail (the on-pitch icon strip) and TraitInfoModal (the
// tabbed detail view opened from it), so the two never drift apart.
export const PITCH_TRAIT_CATALOG: PitchTraitEntry[] = [
  {
    key: 'captain',
    image: CAPTAIN_IMAGE,
    nameKey: 'captain',
    descriptionKey: 'traitDescriptions.captain',
    color: '#8fd3c4',
  },
  ...TRAIT_CARDS.map((card) => ({
    key: card,
    image: TRAIT_CARD_IMAGES[card],
    nameKey: `traitCards.${card}`,
    descriptionKey: `traitDescriptions.${card}`,
    color: TRAIT_COLORS[card],
  })),
];

// Extra Captain's second captain: a captain-like pick, on the pitch's
// trait rail only while that booster is active (pitchTraitsFor). Not part
// of the trait record — it's a booster, not a trait.
export const EXTRA_CAPTAIN_ENTRY: PitchTraitEntry = {
  key: 'extra_captain',
  image: '/boosters/shapes/extra_captain.png',
  nameKey: 'extraCaptain',
  descriptionKey: 'traitDescriptions.extra_captain',
  color: '#5fdcbc',
};

/** The rail's picks this round: the catalog, plus Extra Captain's. */
export function pitchTraitsFor(boostCard: BoostCard | null): PitchTraitEntry[] {
  return boostCard === 'extra_captain'
    ? [...PITCH_TRAIT_CATALOG, EXTRA_CAPTAIN_ENTRY]
    : PITCH_TRAIT_CATALOG;
}

/** Any entry by key, Extra Captain's included (e.g. a card's badges). */
export function pitchTraitEntry(
  key: PitchTraitKey,
): PitchTraitEntry | undefined {
  return key === 'extra_captain'
    ? EXTRA_CAPTAIN_ENTRY
    : PITCH_TRAIT_CATALOG.find((entry) => entry.key === key);
}
