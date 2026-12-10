// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import { playsPosition } from '@/shared/features/players/positions';
import type { PlayerPosition } from '@/shared/features/players/types';
import type { RosterPlayer } from '@/shared/features/roster/types';
import { assignSixthMan } from './bench-split';
import {
  FORMATION_COUNTS,
  POSITIONS,
  STARTER_SLOT_FOR_POSITION,
  type LineupDraft,
} from './draft';
import { keptOut } from './roster-map';
import { nextFreeIndex } from './slot-index';
import type { Formation, LineupSlotType } from './types';

// A full lineup: 5 starters, the 6th man and the bench's 4.
const LINEUP_SIZE = 10;

/**
 * Re-distributes starters when the formation changes. For each position,
 * shrinks by bumping the excess (last by current array order) to the
 * bench, or grows by promoting bench players of that position (if any
 * exist — otherwise the zone is left short, caught by Save-time
 * validation). A locked player (their game has started) may be bumped
 * to the bench but is never promoted from it — the zone is left short
 * instead — unless the lineup is full, where a short zone would push a
 * player off the bench (see the end): `{ blocked: true }` then.
 */
export function applyFormationChange(
  draft: LineupDraft,
  newFormation: Formation,
  playersById: Map<number, RosterPlayer>,
  lockedPlayerIds: Set<number>,
): LineupDraft | { blocked: true } {
  const counts = FORMATION_COUNTS[newFormation];
  const slots = draft.slots.map((slot) => ({ ...slot }));
  // A position the change can't fill (no one on the bench may come in).
  let short = false;
  const mayComeIn = (playerId: number) =>
    !keptOut(playerId, lockedPlayerIds, playersById);
  const plays = (playerId: number, position: PlayerPosition) => {
    const player = playersById.get(playerId)?.player;
    return player ? playsPosition(player, position) : false;
  };
  const move = (playerId: number, slot: LineupSlotType, slotIndex?: number) => {
    const index = slots.findIndex((row) => row.playerId === playerId);
    slots[index] = {
      ...slots[index],
      slot,
      isSixthMan: false,
      slotIndex: slotIndex ?? nextFreeIndex(slots, slot, false),
    };
  };

  // First every position that shrinks gives up its excess to the bench,
  // so a position that grows can then take from all of them (whatever
  // order the positions come in).
  for (const position of POSITIONS) {
    const slotType = STARTER_SLOT_FOR_POSITION[position];
    const current = slots.filter((slot) => slot.slot === slotType);
    if (current.length <= counts[position]) continue;
    // Who hasn't played goes to the bench first: one who has would
    // score half there (and couldn't come back unless he was in the
    // lineup as saved).
    const kept = [
      ...current.filter((slot) => lockedPlayerIds.has(slot.playerId)),
      ...current.filter((slot) => !lockedPlayerIds.has(slot.playerId)),
    ];
    for (const excess of kept.slice(counts[position])) {
      move(excess.playerId, 'bench');
    }
  }

  // Then every position that grows takes from the bench: the plain bench
  // first (never one who has played from it), the 6th man when there's no
  // one else. Still short, a starter of two positions moves over and one
  // from the bench takes his place.
  for (const position of POSITIONS) {
    const slotType = STARTER_SLOT_FOR_POSITION[position];
    let deficit =
      counts[position] - slots.filter((slot) => slot.slot === slotType).length;
    if (deficit <= 0) continue;
    const fromBench = (sixth: boolean) =>
      slots.filter(
        (slot) =>
          slot.slot === 'bench' &&
          slot.isSixthMan === sixth &&
          (sixth || mayComeIn(slot.playerId)) &&
          plays(slot.playerId, position),
      );
    for (const promoted of [...fromBench(false), ...fromBench(true)]) {
      if (deficit === 0) break;
      move(promoted.playerId, slotType);
      deficit--;
    }
    while (deficit > 0) {
      const swap = slots
        .filter(
          (slot) =>
            slot.slot !== slotType &&
            slot.slot.startsWith('starter_') &&
            plays(slot.playerId, position),
        )
        .map((starter) => {
          const from = POSITIONS.find(
            (other) => STARTER_SLOT_FOR_POSITION[other] === starter.slot,
          )!;
          const cover = slots.find(
            (slot) =>
              slot.slot === 'bench' &&
              (slot.isSixthMan || mayComeIn(slot.playerId)) &&
              plays(slot.playerId, from),
          );
          return cover ? { starter, cover } : null;
        })
        .find((pair) => pair !== null);
      if (!swap) break;
      move(swap.cover.playerId, swap.starter.slot, swap.starter.slotIndex);
      move(swap.starter.playerId, slotType);
      deficit--;
    }
    if (deficit > 0) short = true;
  }

  // A kept starter can sit on a zone index the new formation no longer
  // renders — e.g. the left forward (index 0) was released, then the
  // formation shrinks to 1 forward: the remaining forward still carries
  // index 1 and would vanish from the court. Move any such starter into
  // the lowest free zone that still exists.
  for (const position of POSITIONS) {
    const slotType = STARTER_SLOT_FOR_POSITION[position];
    for (let i = 0; i < slots.length; i++) {
      if (slots[i].slot !== slotType || slots[i].slotIndex < counts[position]) {
        continue;
      }
      slots[i] = {
        ...slots[i],
        slotIndex: nextFreeIndex(slots, slotType, false),
      };
    }
  }

  // A full lineup (5 starters, the 6th man, the bench) left short — only
  // between game days, when who could come in has already played — would
  // push a 5th player onto a bench that shows 4 (or into reserves a
  // Classic team doesn't have): he'd be gone from the editor. Refused
  // instead; a roster still being built may stay short.
  const full =
    slots.filter((slot) => slot.slot !== 'reserve').length >= LINEUP_SIZE &&
    !draft.slots.some((slot) => slot.slot === 'reserve');
  if (short && full) {
    return { blocked: true };
  }

  // Growing a position can consume the existing 6th man as its only spare,
  // which would otherwise leave 0 6th man and 5 plain-bench entries —
  // re-normalize back to 4 bench + 1 6th man, same invariant
  // distributeIntoFormation maintains on first build. The new 6th man is
  // one who may come in; when nobody may, the change is refused too.
  const result = assignSixthMan(
    { ...draft, formation: newFormation, slots },
    mayComeIn,
  );
  const sixth = result.slots.find((slot) => slot.isSixthMan);
  const wasSixth = draft.slots.find((slot) => slot.isSixthMan);
  if (
    full &&
    sixth &&
    sixth.playerId !== wasSixth?.playerId &&
    !mayComeIn(sixth.playerId)
  ) {
    return { blocked: true };
  }
  return result;
}
