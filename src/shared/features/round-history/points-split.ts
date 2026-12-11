// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import type { PitchTraitKey } from '@/shared/features/lineup/pitch-trait-catalog';
import { TRAIT_COLUMN, TRAIT_RATE } from '@/shared/features/lineup/trait-rates';
import type { DraftSlot } from '@/shared/features/lineup/draft';
import type { BoostCard, TraitCard } from '@/shared/features/lineup/types';
import type { RosterPlayer } from '@/shared/features/roster/types';
import type { RoundHistorySlot, TraitOutcome } from './types';

export type PointsSplit = {
  // What his PIR counts for the team: half on the plain bench.
  pir: number;
  // What his pick brought (the captaincy or a card) — null without one.
  pick: number | null;
  pickKey: PitchTraitKey | null;
  // Each pick on its own (the captaincy, each card) with what it brought.
  picks: { key: PitchTraitKey; points: number }[];
  total: number;
};

const oneDecimal = (value: number) => Math.round(value * 10) / 10;

/**
 * A played slot's points as its card splits them: PIR as it counts (the
 * plain bench at 50%, unless Bench Boost), what the captaincy or his
 * trait card added, and the two together. The round's Boost 50/100
 * multiplies the team's total, not a player's, so it isn't here. Null
 * before he has played.
 */
export function slotPointsSplit(
  slot: RoundHistorySlot,
  outcomes: TraitOutcome[],
  boost: BoostCard | null,
): PointsSplit | null {
  if (slot.points === null) return null;

  const benched =
    slot.slot === 'bench' && !slot.is_sixth_man && boost !== 'bench_boost';
  const pir = slot.points * (benched ? 0.5 : 1);
  const outcome = (trait: string) =>
    outcomes.find((o) => o.player_id === slot.player_id && o.trait === trait);

  // Up to two picks: the captaincy and a card, or two cards — all
  // added up, the first one's icon shown.
  let pick: number | null = null;
  let pickKey: PitchTraitKey | null = null;
  const picks: PointsSplit['picks'] = [];
  const add = (key: PitchTraitKey, points: number) => {
    pickKey ??= key;
    pick = (pick ?? 0) + points;
    picks.push({ key, points: oneDecimal(points) });
  };
  if (slot.is_captain) {
    add(
      'captain',
      outcome('captain')?.points ?? pir * (boost === 'triple_captain' ? 2 : 1),
    );
  } else if (slot.is_extra_captain && boost === 'extra_captain') {
    add('extra_captain', pir);
  }
  for (const card of slot.trait_cards) {
    add(card, outcome(card)?.points ?? 0);
  }

  return {
    pir: oneDecimal(pir),
    pick: pick === null ? null : oneDecimal(pick),
    pickKey,
    picks,
    total: oneDecimal(pir + (pick ?? 0)),
  };
}

/**
 * The same split for the lineup editor's draft (between game days): his
 * PIR as it counts where he now sits, what his pick there brings — the
 * captaincy his PIR again, a card his count in its category times its
 * rate — and the total. Follows the draft, so it moves with an unsaved
 * change. Null before he has played.
 */
export function draftPointsSplit({
  points,
  stats,
  benched,
  isCaptain,
  isExtraCaptain,
  traitCards,
}: {
  points: number | null;
  stats: Record<string, number> | null | undefined;
  benched: boolean;
  isCaptain: boolean;
  isExtraCaptain: boolean;
  traitCards: TraitCard[];
}): PointsSplit | null {
  if (points === null) return null;

  const pir = points * (benched ? 0.5 : 1);
  const captaincy = isCaptain || isExtraCaptain;
  const pickKey: PitchTraitKey | null = isCaptain
    ? 'captain'
    : isExtraCaptain
      ? 'extra_captain'
      : (traitCards[0] ?? null);
  // The captaincy his PIR again, each card its count times its rate.
  const cards = traitCards.reduce(
    (sum, card) => sum + (stats?.[TRAIT_COLUMN[card]] ?? 0) * TRAIT_RATE[card],
    0,
  );
  const pick =
    captaincy || traitCards.length > 0 ? (captaincy ? pir : 0) + cards : null;
  const picks: PointsSplit['picks'] = [
    ...(captaincy
      ? [
          {
            key: (isCaptain ? 'captain' : 'extra_captain') as PitchTraitKey,
            points: oneDecimal(pir),
          },
        ]
      : []),
    ...traitCards.map((card) => ({
      key: card,
      points: oneDecimal((stats?.[TRAIT_COLUMN[card]] ?? 0) * TRAIT_RATE[card]),
    })),
  ];

  return {
    pir: oneDecimal(pir),
    pick: pick === null ? null : oneDecimal(pick),
    pickKey,
    picks,
    total: oneDecimal(pir + (pick ?? 0)),
  };
}

/** draftPointsSplit for a player where he sits in the draft (null: not in it, or not played). */
export function draftSlotSplit(
  slot: DraftSlot | undefined,
  player: RosterPlayer | null,
): PointsSplit | null {
  if (!slot || !player) return null;
  return draftPointsSplit({
    points: player.round_points,
    stats: player.round_stats,
    benched: slot.slot === 'bench' && !slot.isSixthMan,
    isCaptain: slot.isCaptain,
    isExtraCaptain: Boolean(slot.isExtraCaptain),
    traitCards: slot.traitCards,
  });
}
