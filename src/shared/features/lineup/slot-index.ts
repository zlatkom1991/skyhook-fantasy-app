// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import type { DraftSlot } from './draft';
import type { LineupSlotType } from './types';

/**
 * Assigns each item a `slotIndex` — its spot within its own
 * `(slot, isSixthMan)` group: the one it already has (a lineup as saved,
 * which keeps them) when no one before it in the group took it, else the
 * lowest free one. Used when a draft is built; every mutation after that
 * maintains the indices explicitly instead of re-deriving them.
 */
export function withSlotIndices<
  T extends {
    slot: LineupSlotType;
    isSixthMan: boolean;
    slotIndex?: number | null;
  },
>(items: T[]): (T & { slotIndex: number })[] {
  // A spot already given (as saved) is kept, unless another player of
  // the group has it already; everyone else takes the lowest free one.
  const taken = new Map<string, Set<number>>();
  const group = (item: T) => {
    const key = `${item.slot}:${item.isSixthMan}`;
    if (!taken.has(key)) taken.set(key, new Set());
    return taken.get(key)!;
  };
  const kept = items.map((item) => {
    const spots = group(item);
    const index = item.slotIndex;
    if (typeof index !== 'number' || spots.has(index)) return null;
    spots.add(index);
    return index;
  });

  return items.map((item, position) => {
    const keptIndex = kept[position];
    if (keptIndex !== null) return { ...item, slotIndex: keptIndex };
    const spots = group(item);
    let index = 0;
    while (spots.has(index)) index++;
    spots.add(index);
    return { ...item, slotIndex: index };
  });
}

/** The lowest `slotIndex` not already used within `(slotType, isSixthMan)`. */
export function nextFreeIndex(
  slots: DraftSlot[],
  slotType: LineupSlotType,
  isSixthMan: boolean,
): number {
  const used = new Set(
    slots
      .filter(
        (slot) => slot.slot === slotType && slot.isSixthMan === isSixthMan,
      )
      .map((slot) => slot.slotIndex),
  );

  let index = 0;
  while (used.has(index)) index++;

  return index;
}
