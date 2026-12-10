// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import { playsPosition } from '@/shared/features/players/positions';
import type { PlayerPosition } from '@/shared/features/players/types';
import type { RosterPlayer } from '@/shared/features/roster/types';
import { assignSixthMan, withoutRoles } from './bench-split';
import { applyFormationChange } from './formation-change';
import { keptOut, rosterById } from './roster-map';
import { withSlotIndices } from './slot-index';
import type {
  BoostCard,
  CoachTactic,
  Formation,
  Lineup,
  LineupSlotType,
  SaveLineupPayload,
  TraitCard,
} from './types';

// Kept here for the callers that import them from the draft.
export { lockedPlayerIds, rosterById } from './roster-map';

export type DraftSlot = {
  playerId: number;
  slot: LineupSlotType;
  // Stable position within `slot`'s own group — which starter_forward
  // zone (0, 1, ...), or which of the 4 regular bench zones — kept
  // explicit instead of implied by array order, so removing one slot (a
  // release) never visually shifts a sibling into its place. Always 0
  // for the 6th man, a single zone with nothing to distinguish.
  slotIndex: number;
  isCaptain: boolean;
  // Extra Captain's second captain — only with that booster active (see
  // setBoostCard). Optional: most slots are built without it.
  isExtraCaptain?: boolean;
  isSixthMan: boolean;
  // At most 2 traits total on one player — captain plus one card, or
  // any two different cards. See trait-assignment.ts's canAssignTrait.
  traitCards: TraitCard[];
};

export type LineupDraft = {
  formation: Formation;
  slots: DraftSlot[];
  boostCardActivated: BoostCard | null;
  // The coach's tactic. Undefined: the lineup came without one to keep
  // (a from-scratch build), so a save leaves the server's as it is.
  coachTactic?: CoachTactic | null;
};

export type SlotTarget =
  | { type: 'starter'; position: PlayerPosition; index: number }
  | { type: 'sixth_man' }
  | { type: 'bench'; index: number }
  // Off the lineup (a roster with reserves): any position, no role.
  | { type: 'reserve'; index: number };

/** The slot type a target puts a player in. */
function slotTypeFor(target: SlotTarget): LineupSlotType {
  if (target.type === 'starter')
    return STARTER_SLOT_FOR_POSITION[target.position];
  return target.type === 'reserve' ? 'reserve' : 'bench';
}

/** A complete Points-format roster is always exactly this many players. */
export const REQUIRED_ROSTER_SIZE = 10;

export { BENCH_SIZE } from './bench-split';
export { applyFormationChange } from './formation-change';

export const REQUIRED_POSITION_COUNTS: Record<PlayerPosition, number> = {
  guard: 4,
  forward: 4,
  center: 2,
};

const DEFAULT_FORMATION: Formation = '2-2-1';

export const FORMATION_COUNTS: Record<
  Formation,
  Record<PlayerPosition, number>
> = {
  '1-2-2': { guard: 1, forward: 2, center: 2 },
  '1-3-1': { guard: 1, forward: 3, center: 1 },
  '2-1-2': { guard: 2, forward: 1, center: 2 },
  '2-2-1': { guard: 2, forward: 2, center: 1 },
  '3-1-1': { guard: 3, forward: 1, center: 1 },
};

export const STARTER_SLOT_FOR_POSITION: Record<PlayerPosition, LineupSlotType> =
  {
    guard: 'starter_guard',
    forward: 'starter_forward',
    center: 'starter_center',
  };

export const POSITION_FOR_STARTER_SLOT: Partial<
  Record<LineupSlotType, PlayerPosition>
> = {
  starter_guard: 'guard',
  starter_forward: 'forward',
  starter_center: 'center',
};

export { withSlotIndices } from './slot-index';

export const POSITIONS: PlayerPosition[] = ['guard', 'forward', 'center'];

/** How many starters of each position the given formation needs. */
export function startersNeeded(
  formation: Formation,
): Record<PlayerPosition, number> {
  return FORMATION_COUNTS[formation];
}

/**
 * Builds the starting draft for the editor — from a persisted or suggested
 * lineup when one exists (`slots.length > 0`, whether `persisted` or not),
 * carrying over its captain/trait-card/boost-card choices, or from scratch
 * (every roster player on the bench, then distributed into the default
 * formation, nothing selected) when there's nothing to start from.
 */
export function buildInitialDraft(
  lineup: Lineup | undefined,
  roster: RosterPlayer[],
): LineupDraft {
  if (lineup && lineup.slots.length > 0) {
    return {
      formation: lineup.formation ?? DEFAULT_FORMATION,
      boostCardActivated: lineup.boost_card_activated,
      coachTactic: lineup.coach_tactic ?? null,
      slots: withSlotIndices(
        lineup.slots.map((slot) => ({
          playerId: slot.player_id,
          slot: slot.slot,
          slotIndex: slot.slot_index,
          isCaptain: slot.is_captain,
          isExtraCaptain: slot.is_extra_captain ?? false,
          isSixthMan: slot.is_sixth_man,
          traitCards: slot.trait_cards,
        })),
      ),
    };
  }

  return {
    ...distributeIntoFormation(roster, DEFAULT_FORMATION),
    coachTactic: lineup?.coach_tactic,
  };
}

/**
 * Puts every one of `roster` on the bench, then distributes them into
 * `formation`'s starters (rest stay on bench) — shared by
 * `buildInitialDraft`'s from-scratch branch and by the lineup editor's
 * Auto-pick, which redistributes a freshly suggested roster into whatever
 * formation is currently selected. `boostCardActivated` defaults to null
 * (nothing to carry over on a from-scratch build) but Auto-pick passes the
 * current draft's value through — the boost card is a whole-team choice
 * independent of which players are on the roster, so rebuilding the roster
 * shouldn't silently clear it.
 */
export function distributeIntoFormation(
  roster: RosterPlayer[],
  formation: Formation,
  boostCardActivated: BoostCard | null = null,
): LineupDraft {
  const allBench: LineupDraft = {
    formation,
    boostCardActivated,
    slots: roster.map((rosterPlayer, slotIndex) => ({
      playerId: rosterPlayer.player.id,
      slot: 'bench',
      slotIndex,
      isCaptain: false,
      isSixthMan: false,
      traitCards: [],
    })),
  };

  const result = applyFormationChange(
    allBench,
    formation,
    rosterById(roster),
    new Set(),
  );

  // Starting from all-bench with no locked players can never be blocked —
  // this fallback only exists to satisfy the type checker.
  const distributed = 'blocked' in result ? allBench : result;

  return assignSixthMan(distributed);
}

/** The occupant of `target` in `draft`, if any (single-slot lookup shared by canDropOn/moveOrSwapPlayer). */
function findOccupant(
  draft: LineupDraft,
  target: SlotTarget,
): DraftSlot | undefined {
  if (target.type === 'sixth_man') {
    return draft.slots.find((slot) => slot.isSixthMan);
  }

  const slotType = slotTypeFor(target);

  return draft.slots.find(
    (slot) =>
      slot.slot === slotType &&
      !slot.isSixthMan &&
      slot.slotIndex === target.index,
  );
}

/** A starter or the 6th man — the spots that score in full. */
function isInLineup(slot: DraftSlot): boolean {
  return (slot.slot !== 'bench' && slot.slot !== 'reserve') || slot.isSixthMan;
}

/** The position a slot requires, if any — undefined for bench/6th-man, which take any position. */
function vacatedPositionFor(slot: DraftSlot): PlayerPosition | undefined {
  return slot.isSixthMan ? undefined : POSITION_FOR_STARTER_SLOT[slot.slot];
}

/**
 * Whether dropping `playerId` onto `target` would succeed — the single
 * source of truth for both the actual move (`moveOrSwapPlayer`'s guard)
 * and the UI's drop-zone dimming while a drag is in progress. A starter
 * zone requires a matching position; bench/6th-man take any position
 * *unless* bumping their occupant back out would leave that occupant
 * sitting in the dragged player's old starter slot with the wrong
 * position — e.g. dragging a guard onto a forward-occupied bench slot
 * would otherwise leave that forward in the vacated starter_guard slot.
 *
 * A locked player (their game has started — between the round's game
 * days) may leave the lineup or move within it, but never come into it:
 * not from the bench into a starter spot or the 6th man, whether dragged
 * there or swapped there as the occupant.
 */
export function canDropOn(
  draft: LineupDraft,
  playerId: number,
  target: SlotTarget,
  playersById: Map<number, RosterPlayer>,
  lockedPlayerIds: Set<number>,
): boolean {
  const draggedPlayer = playersById.get(playerId);
  if (!draggedPlayer) {
    return false;
  }

  if (
    target.type === 'starter' &&
    !playsPosition(draggedPlayer.player, target.position)
  ) {
    return false;
  }

  const draggedSlot = draft.slots.find((slot) => slot.playerId === playerId);
  if (!draggedSlot) {
    return false;
  }

  const targetIsIn = target.type !== 'bench' && target.type !== 'reserve';
  if (
    keptOut(playerId, lockedPlayerIds, playersById) &&
    targetIsIn &&
    !isInLineup(draggedSlot)
  ) {
    return false;
  }

  const occupant = findOccupant(draft, target);
  if (!occupant || occupant.playerId === playerId) {
    return true;
  }

  // The occupant takes the dragged player's old spot.
  if (
    keptOut(occupant.playerId, lockedPlayerIds, playersById) &&
    isInLineup(draggedSlot) &&
    !isInLineup(occupant)
  ) {
    return false;
  }

  const vacatedPosition = vacatedPositionFor(draggedSlot);
  if (!vacatedPosition) {
    return true;
  }

  const occupantPlayer = playersById.get(occupant.playerId)?.player;
  return occupantPlayer
    ? playsPosition(occupantPlayer, vacatedPosition)
    : false;
}

/**
 * Moves a player to `target`, swapping with whoever currently occupies
 * that exact zone — starter and bench zones are both indexed (a formation
 * can have several starters of the same position, and the bench has 4
 * fixed slots), 6th man is a single zone. No-ops (returns `draft`
 * unchanged) whenever `canDropOn` says the drop is invalid — see its
 * docs for the full list of reasons.
 */
export function moveOrSwapPlayer(
  draft: LineupDraft,
  playerId: number,
  target: SlotTarget,
  playersById: Map<number, RosterPlayer>,
  lockedPlayerIds: Set<number>,
): LineupDraft {
  if (!canDropOn(draft, playerId, target, playersById, lockedPlayerIds)) {
    return draft;
  }

  const slots = draft.slots.map((slot) => ({ ...slot }));
  const draggedIndex = slots.findIndex((slot) => slot.playerId === playerId);

  const targetSlotType = slotTypeFor(target);
  const targetIsSixthMan = target.type === 'sixth_man';

  const occupant = findOccupant(draft, target);
  const occupantIndex = occupant
    ? slots.findIndex((slot) => slot.playerId === occupant.playerId)
    : -1;
  // Captured before either slot is mutated below — the occupant (if any)
  // takes over exactly where the dragged player is vacating, the same
  // way a release leaves its own exact slot empty rather than shifting
  // a sibling into it.
  const draggedOldIndex = slots[draggedIndex].slotIndex;

  if (occupantIndex !== -1 && occupantIndex !== draggedIndex) {
    slots[occupantIndex] = withoutRoles({
      ...slots[occupantIndex],
      slot: slots[draggedIndex].slot,
      isSixthMan: slots[draggedIndex].isSixthMan,
      slotIndex: draggedOldIndex,
    });
  }

  slots[draggedIndex] = withoutRoles({
    ...slots[draggedIndex],
    slot: targetSlotType,
    isSixthMan: targetIsSixthMan,
    slotIndex: target.type === 'sixth_man' ? 0 : target.index,
  });

  // Picks (captain, cards) stay with their players wherever they go —
  // the bench can hold them too.
  return { ...draft, slots };
}

/**
 * Roster players eligible to be dragged/swapped into `target` — position-
 * matching for a starter zone, anyone for bench/6th-man; a locked player
 * (their game already started this round) only for the bench — they can
 * leave the lineup, not come into it.
 */
export function eligiblePlayersFor(
  roster: RosterPlayer[],
  target: SlotTarget,
): RosterPlayer[] {
  return roster.filter((rosterPlayer) => {
    if (
      rosterPlayer.locked &&
      !rosterPlayer.saved?.in &&
      target.type !== 'bench' &&
      target.type !== 'reserve'
    ) {
      return false;
    }

    if (target.type === 'starter') {
      return playsPosition(rosterPlayer.player, target.position);
    }

    return true;
  });
}

export function toSaveLineupPayload(draft: LineupDraft): SaveLineupPayload {
  return {
    formation: draft.formation,
    boost_card_activated: draft.boostCardActivated,
    ...(draft.coachTactic !== undefined && {
      coach_tactic: draft.coachTactic,
    }),
    slots: draft.slots.map((slot) => ({
      player_id: slot.playerId,
      slot: slot.slot,
      slot_index: slot.slotIndex,
      is_captain: slot.isCaptain,
      is_extra_captain: slot.isExtraCaptain ?? false,
      is_sixth_man: slot.isSixthMan,
      trait_cards: slot.traitCards,
    })),
  };
}

/**
 * Adds a newly bought player (not yet present in the draft) directly into
 * `target` — there's no occupant to displace, since this is only reachable
 * from an empty-slot buy flow (see lineup-editor.tsx's openBuyDialog), which
 * only targets zones that are already empty.
 */
export function placePlayerInSlot(
  draft: LineupDraft,
  playerId: number,
  target: SlotTarget,
): LineupDraft {
  const newSlot: DraftSlot = {
    playerId,
    slot: slotTypeFor(target),
    slotIndex: target.type === 'sixth_man' ? 0 : target.index,
    isCaptain: false,
    isSixthMan: target.type === 'sixth_man',
    traitCards: [],
  };

  return {
    ...draft,
    slots: [
      ...draft.slots.filter((slot) => slot.playerId !== playerId),
      newSlot,
    ],
  };
}

/** Removes a player from the draft after they've been released from the roster. */
export function removePlayerFromDraft(
  draft: LineupDraft,
  playerId: number,
): LineupDraft {
  return {
    ...draft,
    slots: draft.slots.filter((slot) => slot.playerId !== playerId),
  };
}

/**
 * The zone a player currently occupies, as a `SlotTarget` — used to drive
 * the click-to-swap dialog (list candidates eligible for *this* zone,
 * then move the chosen candidate into it, which naturally swaps the
 * clicked player out). Null if the player isn't in the draft at all.
 */
export function currentZoneFor(
  draft: LineupDraft,
  playerId: number,
): SlotTarget | null {
  const slot = draft.slots.find((s) => s.playerId === playerId);
  if (!slot) {
    return null;
  }

  if (slot.isSixthMan) {
    return { type: 'sixth_man' };
  }

  if (slot.slot === 'reserve') {
    return { type: 'reserve', index: slot.slotIndex };
  }

  const position = POSITION_FOR_STARTER_SLOT[slot.slot];
  if (!position) {
    return { type: 'bench', index: slot.slotIndex };
  }

  return { type: 'starter', position, index: slot.slotIndex };
}

// Budget math lives in ./budget; re-exported for existing imports.
export { editorBudget, effectiveBudget } from './budget';

/** The set of player ids currently in the draft — the `PUT /roster` payload's `player_ids`. */
export function rosterPlayerIds(draft: LineupDraft): number[] {
  return draft.slots.map((slot) => slot.playerId);
}

/**
 * Sets `playerId` as the lineup's one captain, clearing any previous one —
 * the backend allows at most 1, so picking a new captain is a free switch,
 * same mental model as picking a coach. `playerId: null` just clears.
 */
export function setCaptain(
  draft: LineupDraft,
  playerId: number | null,
): LineupDraft {
  return {
    ...draft,
    slots: draft.slots.map((slot) => ({
      ...slot,
      isCaptain: slot.playerId === playerId,
    })),
  };
}

/**
 * Activates (or clears, with `null`) the team's one-time season boost
 * card for this round. Switching away from Extra Captain drops its
 * second captain — the API rejects one without the card.
 */
export function setBoostCard(
  draft: LineupDraft,
  card: BoostCard | null,
): LineupDraft {
  return {
    ...draft,
    boostCardActivated: card,
    slots:
      card === 'extra_captain'
        ? draft.slots
        : draft.slots.map((slot) =>
            slot.isExtraCaptain ? { ...slot, isExtraCaptain: false } : slot,
          ),
  };
}

/** Picks (or clears, with `null`) the coach's tactic for the round. */
export function setCoachTactic(
  draft: LineupDraft,
  tactic: CoachTactic | null,
): LineupDraft {
  return { ...draft, coachTactic: tactic };
}

/** Sets (or clears, with `null`) Extra Captain's second captain. */
export function setExtraCaptain(
  draft: LineupDraft,
  playerId: number | null,
): LineupDraft {
  return {
    ...draft,
    slots: draft.slots.map((slot) => ({
      ...slot,
      isExtraCaptain: slot.playerId === playerId,
    })),
  };
}
