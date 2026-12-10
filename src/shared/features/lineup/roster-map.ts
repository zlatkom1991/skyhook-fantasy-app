// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import type { RosterPlayer } from '@/shared/features/roster/types';
import type { Lineup } from './types';

/**
 * The roster by player id — with, for each one who has played, where he
 * stood in `saved` (the lineup as saved): he may go back there.
 */
export function rosterById(
  roster: RosterPlayer[],
  saved?: Pick<Lineup, 'persisted' | 'slots'> | null,
): Map<number, RosterPlayer> {
  const held = new Map(
    saved?.persisted ? saved.slots.map((slot) => [slot.player_id, slot]) : [],
  );
  return new Map(
    roster.map((rosterPlayer) => {
      const slot = held.get(rosterPlayer.player.id);
      if (!rosterPlayer.locked || !slot) {
        return [rosterPlayer.player.id, rosterPlayer];
      }
      const picks: string[] = [...slot.trait_cards];
      if (slot.is_captain) picks.push('captain');
      if (slot.is_extra_captain) picks.push('extra_captain');
      const isIn =
        (slot.slot !== 'bench' && slot.slot !== 'reserve') || slot.is_sixth_man;
      return [
        rosterPlayer.player.id,
        { ...rosterPlayer, saved: { in: isIn, picks } },
      ];
    }),
  );
}

export function lockedPlayerIds(roster: RosterPlayer[]): Set<number> {
  return new Set(
    roster
      .filter((rosterPlayer) => rosterPlayer.locked)
      .map((rosterPlayer) => rosterPlayer.player.id),
  );
}

/** Has played, and can't come into the lineup: he wasn't in it as saved. */
export function keptOut(
  playerId: number,
  lockedPlayerIds: Set<number>,
  playersById: Map<number, RosterPlayer>,
): boolean {
  return lockedPlayerIds.has(playerId) && !playersById.get(playerId)?.saved?.in;
}
