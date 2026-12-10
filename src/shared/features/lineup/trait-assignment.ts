// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import type { DraftSlot, LineupDraft } from './draft';
import { TRAIT_CARDS } from './trait-cards';
import type { PitchTraitEntry, PitchTraitKey } from './pitch-trait-catalog';
import type { TraitCard } from './types';
import type { RosterPlayer } from '@/shared/features/roster/types';
import { listPlayerName } from '@/shared/features/players/player-name';

// Split out of draft.ts purely to keep that file under its line limit —
// same "pure draft logic, no React/DOM" convention, just for the
// captain/trait-card assignment rules specifically (drag-and-drop onto a
// player, or TraitInfoModal's holder display/eligible-players dropdown).

/** The slot currently holding `key` (captain, or a given trait card), if any — each is single-holder, even though a slot can hold up to 2 different cards at once. */
export function traitHolderSlot(
  key: PitchTraitKey,
  slots: DraftSlot[],
): DraftSlot | undefined {
  if (key === 'captain') return slots.find((slot) => slot.isCaptain);
  if (key === 'extra_captain') {
    return slots.find((slot) => slot.isExtraCaptain);
  }
  return slots.find((slot) => slot.traitCards.includes(key));
}

/**
 * Picks one player may hold — the captaincy (or the second one) and a
 * card, or two different cards — like the API
 * (LineupService::MAX_TRAITS_PER_PLAYER).
 */
export const MAX_TRAITS_PER_PLAYER = 2;

/** Captain, second captain and cards — a player holds at most two. */
export function traitCount(slot: DraftSlot): number {
  return (
    (slot.isCaptain ? 1 : 0) +
    (slot.isExtraCaptain ? 1 : 0) +
    slot.traitCards.length
  );
}

/**
 * Whether `player` (currently in `slot`) can receive `key` (captain, or
 * a trait card) right now — mirrors the backend's
 * LineupService::assertCaptainAndTraitCardAssignment: anyone in the
 * lineup, the bench included, with room left — two picks per player,
 * the captaincy counting as one (never both captaincies); neither goes
 * to a locked player (their own game already started — a pick can leave
 * them between game days, never reach them); both exclude a postponed
 * player regardless. The single source of truth for both drag-and-drop's
 * rejection and TraitInfoModal's eligible-players dropdown.
 *
 * So this also blocks `key` once `slot` is full (unless it already holds
 * `key`, a no-op).
 */
export function canAssignTrait(
  key: PitchTraitKey,
  player: RosterPlayer,
  slot: DraftSlot | undefined,
): boolean {
  if (!slot) return false;
  if (player.postponed) return false;
  // A reserve sits out: no captaincy, no card.
  if (slot.slot === 'reserve') return false;

  const room = traitCount(slot) < MAX_TRAITS_PER_PLAYER;
  // One who has played may take back only what he held as saved.
  const heldAsSaved = Boolean(player.saved?.picks.includes(key));

  // The two captains are different players.
  if (key === 'captain') {
    if (slot.isExtraCaptain || (player.locked && !heldAsSaved)) return false;
    return slot.isCaptain || room;
  }

  if (key === 'extra_captain') {
    if (slot.isCaptain || (player.locked && !heldAsSaved)) return false;
    return Boolean(slot.isExtraCaptain) || room;
  }

  if (player.locked) {
    return slot.traitCards.includes(key) || (heldAsSaved && room);
  }
  return slot.traitCards.includes(key) || room;
}

/** Roster players eligible to receive `key` right now — see `canAssignTrait`. */
export function eligiblePlayersForTrait(
  key: PitchTraitKey,
  slots: DraftSlot[],
  playersById: Map<number, RosterPlayer>,
): RosterPlayer[] {
  return slots
    .map((slot) => ({ slot, player: playersById.get(slot.playerId) }))
    .filter(
      (entry): entry is { slot: DraftSlot; player: RosterPlayer } =>
        entry.player !== undefined,
    )
    .filter(({ slot, player }) => canAssignTrait(key, player, slot))
    .map(({ player }) => player);
}

/** The picks (captain, trait cards) no one holds yet — Save waits for them. */
export function unplacedTraits(
  traits: PitchTraitEntry[],
  slots: DraftSlot[],
): PitchTraitEntry[] {
  return traits.filter((entry) => !traitHolderSlot(entry.key, slots));
}

/**
 * Players holding more than two picks (captain, second captain, cards) —
 * never reachable by assigning (canAssignTrait stops at two), but a
 * lineup could arrive that way; Save waits until it's fixed, like the API
 * (LineupService) would refuse it.
 */
export function overloadedPlayerNames(
  draft: LineupDraft,
  playersById: Map<number, RosterPlayer>,
): string[] {
  return draft.slots
    .filter((slot) => traitCount(slot) > MAX_TRAITS_PER_PLAYER)
    .map((slot) =>
      listPlayerName(playersById.get(slot.playerId)?.player.name ?? ''),
    );
}

/**
 * Whether a captain is assigned and all 6 trait cards have each been
 * distributed to a different player — mirrors the backend's mandatory
 * assignment rule (LineupService::assertCaptainAndTraitCardAssignment),
 * gating the Save button the same way `isRosterComplete` does. Doesn't
 * re-check slot eligibility — `setCaptain`/`setTraitCard` are only ever
 * reachable through `canAssignTrait`-gated paths (drag-and-drop or the
 * eligible-players dropdown), and `clearIneligibleTraitAssignments`
 * strips an assignment the moment its player becomes ineligible, so any
 * assignment still in the draft is already on an eligible player.
 */
export function allTraitsAssigned(
  draft: LineupDraft,
  // The cards in play (a Draft Classic league may leave some out).
  cardsInPlay: readonly TraitCard[] = TRAIT_CARDS,
): boolean {
  if (!draft.slots.some((slot) => slot.isCaptain)) {
    return false;
  }

  // Extra Captain also needs its second captain picked.
  if (
    draft.boostCardActivated === 'extra_captain' &&
    !draft.slots.some((slot) => slot.isExtraCaptain)
  ) {
    return false;
  }

  const assignedCards = new Set(draft.slots.flatMap((slot) => slot.traitCards));

  return cardsInPlay.every((card) => assignedCards.has(card));
}

/**
 * Gives `playerId` `card`, taking it away from whoever else might
 * already hold it — each of the 6 distinct cards has its own single
 * holder across the team, same "free reassignment" model as
 * `setCaptain`, but unlike captain a player can hold up to 2 of these
 * at once (see `canAssignTrait`), so this only ever *adds* `card` to
 * `playerId`'s own list, never replacing a different card they already
 * hold. All 6 must eventually be distributed, one per eligible player,
 * before saving — see `allTraitsAssigned`.
 */
export function assignTraitCard(
  draft: LineupDraft,
  playerId: number,
  card: TraitCard,
): LineupDraft {
  return {
    ...draft,
    slots: draft.slots.map((slot) => {
      if (slot.playerId === playerId) {
        return slot.traitCards.includes(card)
          ? slot
          : { ...slot, traitCards: [...slot.traitCards, card] };
      }
      return slot.traitCards.includes(card)
        ? { ...slot, traitCards: slot.traitCards.filter((c) => c !== card) }
        : slot;
    }),
  };
}

/** Removes `card` specifically from `playerId`, leaving any other card they hold untouched. */
export function removeTraitCard(
  draft: LineupDraft,
  playerId: number,
  card: TraitCard,
): LineupDraft {
  return {
    ...draft,
    slots: draft.slots.map((slot) =>
      slot.playerId === playerId
        ? { ...slot, traitCards: slot.traitCards.filter((c) => c !== card) }
        : slot,
    ),
  };
}

/**
 * Every pick back on the rail — the captaincies and all the trait cards —
 * for a manager who'd rather lay them out again from scratch. Only before
 * the round starts (the editor's Clear is off after), when none is
 * locked to anyone yet.
 */
export function clearAllTraits(draft: LineupDraft): LineupDraft {
  return {
    ...draft,
    slots: draft.slots.map((slot) =>
      slot.isCaptain || slot.isExtraCaptain || slot.traitCards.length > 0
        ? { ...slot, isCaptain: false, isExtraCaptain: false, traitCards: [] }
        : slot,
    ),
  };
}
