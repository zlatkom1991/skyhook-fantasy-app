// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import type { DraftSlot, LineupDraft } from './draft';
import { nextFreeIndex } from './slot-index';

/** The bench always has exactly this many fixed slots (10 - 5 starters - 1 sixth man). */
export const BENCH_SIZE = 4;

/** A reserve sits out: no captaincy, no trait card. */
export function withoutRoles(slot: DraftSlot): DraftSlot {
  return slot.slot === 'reserve'
    ? { ...slot, isCaptain: false, isExtraCaptain: false, traitCards: [] }
    : slot;
}

/**
 * The bench only renders BENCH_SIZE (4) fixed slots — on a full 10-player
 * roster, starters always account for exactly 5 (every formation's counts
 * sum to 5), leaving 5 non-starters. Left untouched, all 5 would carry
 * `slot: 'bench'`, so the 5th silently overflows BenchColumns' fixed-size
 * render and becomes invisible, even though positionCounts still tallies
 * it — exactly the "shows full but I can't find the player" bug. Flagging
 * one of them as the 6th man keeps the 4-bench/1-sixth-man split intact.
 */
export function assignSixthMan(
  draft: LineupDraft,
  // Who may come in as the 6th man (between game days, not one who has
  // played from the bench); anyone by default.
  canBeSixth: (playerId: number) => boolean = () => true,
): LineupDraft {
  const benchSlots = draft.slots.filter(
    (slot) => slot.slot === 'bench' && !slot.isSixthMan,
  );

  if (benchSlots.length <= BENCH_SIZE) {
    // Still put any bench player left on a spot the bench doesn't render
    // (a formation change can send a starter to index 4 while the bench
    // is full, then free a spot by promoting someone) onto a free one.
    return { ...draft, slots: withSlotIndicesWhereClashing(draft.slots) };
  }

  const hasSixthMan = draft.slots.some((slot) => slot.isSixthMan);
  // The one past the bench's four (the one who just left the court, as
  // a rule) when he may come in, else the last one on it who may, else
  // him anyway.
  const allowed = (slot: DraftSlot) => canBeSixth(slot.playerId);
  const sixthManPlayerId = hasSixthMan
    ? null
    : (
        benchSlots.slice(BENCH_SIZE).find(allowed) ??
        benchSlots.findLast(allowed) ??
        benchSlots[BENCH_SIZE]
      ).playerId;
  // Past the bench and the 6th man: reserves (a roster of 13).
  const overflow = benchSlots
    .filter((slot) => slot.playerId !== sixthManPlayerId)
    .slice(BENCH_SIZE)
    .map((slot) => slot.playerId);
  const slots = draft.slots.map((slot) => {
    if (slot.playerId === sixthManPlayerId) {
      return { ...slot, isSixthMan: true, slotIndex: 0 };
    }
    return slot;
  });
  for (const playerId of overflow) {
    const index = slots.findIndex((slot) => slot.playerId === playerId);
    slots[index] = withoutRoles({
      ...slots[index],
      slot: 'reserve',
      isSixthMan: false,
      slotIndex: nextFreeIndex(slots, 'reserve', false),
    });
  }
  // The bench's spots stay 0–3 once the overflow has left it.
  const bench = slots.filter(
    (slot) => slot.slot === 'bench' && !slot.isSixthMan,
  );
  bench.forEach((benchSlot, position) => {
    const index = slots.findIndex(
      (slot) => slot.playerId === benchSlot.playerId,
    );
    if (benchSlot.slotIndex >= BENCH_SIZE) {
      slots[index] = { ...slots[index], slotIndex: position };
    }
  });

  return { ...draft, slots: withSlotIndicesWhereClashing(slots) };
}

/**
 * Bench spots kept on 0–3, one player each: a player on a spot past the
 * bench or on one already taken moves to the lowest free spot; everyone
 * else stays where they are.
 */
function withSlotIndicesWhereClashing(slots: DraftSlot[]): DraftSlot[] {
  const taken = new Set<number>();
  const misplaced = new Set<number>();
  for (const slot of slots) {
    if (slot.slot !== 'bench' || slot.isSixthMan) continue;
    if (slot.slotIndex < BENCH_SIZE && !taken.has(slot.slotIndex)) {
      taken.add(slot.slotIndex);
    } else {
      misplaced.add(slot.playerId);
    }
  }
  if (misplaced.size === 0) return slots;

  let next = 0;
  return slots.map((slot) => {
    if (!misplaced.has(slot.playerId)) return slot;
    while (taken.has(next)) next++;
    taken.add(next);
    return { ...slot, slotIndex: next };
  });
}
