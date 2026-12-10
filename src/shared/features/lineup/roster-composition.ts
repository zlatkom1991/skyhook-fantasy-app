// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import { playerPositions } from '@/shared/features/players/positions';
import type { PlayerPosition } from '@/shared/features/players/types';
import type { RosterPlayer } from '@/shared/features/roster/types';
import {
  POSITION_FOR_STARTER_SLOT,
  REQUIRED_POSITION_COUNTS,
  REQUIRED_ROSTER_SIZE,
  type LineupDraft,
} from './draft';
import { bestPositionCounts, fitsPositionCounts } from './position-composition';

// What each player in the draft can count as for the roster's position
// composition: a starter is pinned to their slot's position, anyone else
// to any position they play (a two-position player to either).
export function compositionOptions(
  draft: LineupDraft,
  playersById: Map<number, RosterPlayer>,
): PlayerPosition[][] {
  return draft.slots
    .map((slot) => {
      const starterPosition = POSITION_FOR_STARTER_SLOT[slot.slot];
      if (starterPosition) return [starterPosition];
      const player = playersById.get(slot.playerId)?.player;
      return player ? playerPositions(player) : [];
    })
    .filter((positions) => positions.length > 0);
}

/**
 * Tally of the draft's current players by position — drives the
 * roster-completion indicator. A two-position player is counted as
 * whichever position the roster needs more.
 */
export function positionCounts(
  draft: LineupDraft,
  playersById: Map<number, RosterPlayer>,
): Record<PlayerPosition, number> {
  return bestPositionCounts(
    compositionOptions(draft, playersById),
    REQUIRED_POSITION_COUNTS,
  );
}

/**
 * Whether a player who plays `positions` still fits the roster's
 * composition — for the buy dialog, which greys out who can't be added.
 */
export function canRosterPositions(
  draft: LineupDraft,
  playersById: Map<number, RosterPlayer>,
  positions: PlayerPosition[],
): boolean {
  return fitsPositionCounts(
    [...compositionOptions(draft, playersById), positions],
    REQUIRED_POSITION_COUNTS,
  );
}

/** Whether the draft has exactly the required roster composition and a coach picked — gates the Save button. */
export function isRosterComplete(
  draft: LineupDraft,
  playersById: Map<number, RosterPlayer>,
  coachEuroleagueTeamId: number | null,
): boolean {
  if (
    draft.slots.length !== REQUIRED_ROSTER_SIZE ||
    coachEuroleagueTeamId === null
  ) {
    return false;
  }

  const counts = positionCounts(draft, playersById);

  return (
    counts.guard === REQUIRED_POSITION_COUNTS.guard &&
    counts.forward === REQUIRED_POSITION_COUNTS.forward &&
    counts.center === REQUIRED_POSITION_COUNTS.center
  );
}
