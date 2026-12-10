// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import type { DraftSlot, LineupDraft } from './draft';
import type { PitchTraitKey } from './pitch-trait-catalog';
import {
  canAssignTrait,
  traitCount,
  traitHolderSlot,
} from './trait-assignment';
import type { TraitCard } from './types';
import type { RosterPlayer } from '@/shared/features/roster/types';

// Trading picks between players, and taking one off: the editor's
// "swap" (a pick dropped on — or chosen for — a player with no room for
// it, holding one he trades) and "remove" (a pick taken back to the
// rail). Pure draft logic, beside trait-assignment.ts's two-picks-per-
// player rules.

type Holder = { player: RosterPlayer; slot: DraftSlot };

const isCard = (key: PitchTraitKey) =>
  key !== 'captain' && key !== 'extra_captain';

/** The pick a slot holds — captain, second captain or a card — if any. */
export function heldTrait(slot: DraftSlot): PitchTraitKey | null {
  if (slot.isCaptain) return 'captain';
  if (slot.isExtraCaptain) return 'extra_captain';
  return slot.traitCards[0] ?? null;
}

/**
 * Whether `player` can give `key` up now: a captaincy until his own game
 * starts; a card any time the lineup can change — between game days it
 * may leave one who has played for one who hasn't (or stay), the same as
 * the API.
 */
export function canRemoveTrait(
  key: PitchTraitKey,
  player: RosterPlayer,
): boolean {
  return isCard(key) ? true : !player.locked;
}

// The slot with `from` given up and `to` taken in its place (a card's
// spot kept; the other pick he holds stays).
function trade(
  slot: DraftSlot,
  from: PitchTraitKey,
  to: PitchTraitKey | null,
): DraftSlot {
  const cards = slot.traitCards.filter((card) => card !== from);
  return {
    ...slot,
    isCaptain: to === 'captain' || (slot.isCaptain && from !== 'captain'),
    isExtraCaptain:
      to === 'extra_captain' ||
      (Boolean(slot.isExtraCaptain) && from !== 'extra_captain'),
    traitCards: to !== null && isCard(to) ? [...cards, to as TraitCard] : cards,
  };
}

// Whether he could take `key` were `theirs` gone.
function canTakeInstead(
  key: PitchTraitKey,
  theirs: PitchTraitKey,
  { player, slot }: Holder,
) {
  return canAssignTrait(key, player, trade(slot, theirs, null));
}

/**
 * Whether `key` can go to `target`, who holds another pick, in exchange:
 * `holder` (whoever has `key` now) takes that one, else it goes back to
 * the rail. Both give theirs up and take the other's only as the locks
 * allow (canRemoveTrait, canAssignTrait).
 */
export function canSwapTrait(
  key: PitchTraitKey,
  target: Holder,
  holder: Holder | null,
): boolean {
  const theirs = heldTrait(target.slot);
  if (theirs === null || theirs === key) return false;
  // A swap is for one holding a single pick (with room, `key` just joins
  // it; one holding two gives one back first).
  if (traitCount(target.slot) !== 1) return false;
  if (!canRemoveTrait(theirs, target.player)) return false;
  if (!canTakeInstead(key, theirs, target)) return false;
  if (holder === null) return true;
  if (holder.slot.playerId === target.slot.playerId) return false;
  return (
    canRemoveTrait(key, holder.player) && canTakeInstead(theirs, key, holder)
  );
}

/**
 * `key` to `targetId`, whose own pick goes to `key`'s holder (a swap) —
 * or back to the rail when nobody held `key`. Check canSwapTrait first.
 */
export function swapTrait(
  draft: LineupDraft,
  key: PitchTraitKey,
  targetId: number,
): LineupDraft {
  const target = draft.slots.find((slot) => slot.playerId === targetId);
  const theirs = target ? heldTrait(target) : null;
  if (!target || theirs === null) return draft;
  const holderId = traitHolderSlot(key, draft.slots)?.playerId ?? null;

  return {
    ...draft,
    slots: draft.slots.map((slot) => {
      if (slot.playerId === targetId) return trade(slot, theirs, key);
      if (slot.playerId === holderId) return trade(slot, key, theirs);
      return slot;
    }),
  };
}

/**
 * The players `key` can be swapped to right now — each holding another
 * pick he can trade (see canSwapTrait).
 */
export function swappablePlayersForTrait(
  key: PitchTraitKey,
  slots: DraftSlot[],
  playersById: Map<number, RosterPlayer>,
): { player: RosterPlayer; theirs: PitchTraitKey }[] {
  const holderSlot = traitHolderSlot(key, slots);
  const holderPlayer = holderSlot && playersById.get(holderSlot.playerId);
  const holder =
    holderSlot && holderPlayer
      ? { player: holderPlayer, slot: holderSlot }
      : null;

  return slots.flatMap((slot) => {
    const player = playersById.get(slot.playerId);
    const theirs = heldTrait(slot);
    if (!player || theirs === null) return [];
    // One with room takes it as it is (eligiblePlayersForTrait).
    if (canAssignTrait(key, player, slot)) return [];
    return canSwapTrait(key, { player, slot }, holder)
      ? [{ player, theirs }]
      : [];
  });
}
