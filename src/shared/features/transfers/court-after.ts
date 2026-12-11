// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import type { Formation, Lineup } from '@/shared/features/lineup/types';
import type { PlayerPosition } from '@/shared/features/players/types';
import type { DraftMove, KnownPlayer } from './plan-draft';
import type { RosterSale } from './types';

// One spot on the court after the plan: who stays (sell him), who comes
// in for someone sold (sure, or only "maybe" on an optional move), or
// who's sold with his replacement still to pick.
export type CourtCard = {
  player: KnownPlayer;
  state: 'kept' | 'in' | 'maybe' | 'out';
  // The plan's move behind it (null: he stays).
  moveIndex: number | null;
  // Coming in: the player he replaces.
  insteadOf: string | null;
};

export type CourtAfter = {
  formation: Formation;
  starters: { position: PlayerPosition; index: number; card: CourtCard }[];
  sixth: CourtCard | null;
  bench: CourtCard[];
  reserves: CourtCard[];
  // The head coach, when the league picks one.
  coach: CourtCard | null;
};

const STARTER_POSITION: Record<string, PlayerPosition> = {
  starter_guard: 'guard',
  starter_forward: 'forward',
  starter_center: 'center',
};

type Spot = {
  playerId: number;
  place: PlayerPosition | 'sixth' | 'bench' | 'reserve';
};

/**
 * Where each player stands: the round's lineup — or, without one, a
 * 2-2-1 by position from the roster (the rest on the bench, then the
 * reserves).
 */
function spotsOf(lineup: Lineup | undefined, roster: RosterSale[]): Spot[] {
  const owned = new Set(roster.map((row) => row.id));
  const spots: Spot[] = (lineup?.slots ?? [])
    .filter((slot) => owned.has(slot.player_id))
    .map((slot) => ({
      playerId: slot.player_id,
      place:
        STARTER_POSITION[slot.slot] ??
        (slot.is_sixth_man
          ? 'sixth'
          : slot.slot === 'reserve'
            ? 'reserve'
            : 'bench'),
    }));
  const placed = new Set(spots.map((spot) => spot.playerId));

  if (spots.length === 0) {
    const needed: Record<PlayerPosition, number> = {
      guard: 2,
      forward: 2,
      center: 1,
    };
    let bench = 0;
    for (const row of roster) {
      const position = row.position ?? 'guard';
      if (needed[position] > 0) {
        needed[position] -= 1;
        spots.push({ playerId: row.id, place: position });
      } else {
        spots.push({
          playerId: row.id,
          place: bench === 0 ? 'sixth' : bench <= 4 ? 'bench' : 'reserve',
        });
        bench += 1;
      }
    }
    return spots;
  }

  // Anyone the lineup leaves out sits on the bench.
  for (const row of roster) {
    if (!placed.has(row.id)) {
      spots.push({ playerId: row.id, place: 'bench' });
    }
  }

  return spots;
}

/**
 * One spot after the plan: who's there now, or who comes in for him (a
 * player's id, or a coach as minus his club's).
 */
function cardFor(
  id: number,
  moves: DraftMove[],
  known: Map<number, KnownPlayer>,
): CourtCard | null {
  const sold = known.get(id);
  if (!sold) {
    return null;
  }
  const moveIndex = moves.findIndex((move) => move.sellId === id);
  const move = moveIndex >= 0 ? moves[moveIndex] : undefined;
  const incoming = move?.buyId != null ? known.get(move.buyId) : undefined;

  return move && incoming
    ? {
        player: incoming,
        state: move.mandatory ? 'in' : 'maybe',
        moveIndex,
        insteadOf: sold.name,
      }
    : {
        player: sold,
        state: move ? 'out' : 'kept',
        moveIndex: move ? moveIndex : null,
        insteadOf: null,
      };
}

/** The team on the court if the plan goes through in full. */
export function courtAfter(
  lineup: Lineup | undefined,
  roster: RosterSale[],
  moves: DraftMove[],
  known: Map<number, KnownPlayer>,
  // The team's coach's club, if it has one.
  coachId: number | null = null,
): CourtAfter {
  const result: CourtAfter = {
    formation: lineup?.slots.length ? (lineup.formation ?? '2-2-1') : '2-2-1',
    starters: [],
    sixth: null,
    bench: [],
    reserves: [],
    coach: coachId === null ? null : cardFor(-coachId, moves, known),
  };
  const counts: Record<PlayerPosition, number> = {
    guard: 0,
    forward: 0,
    center: 0,
  };

  for (const spot of spotsOf(lineup, roster)) {
    const card = cardFor(spot.playerId, moves, known);
    if (!card) {
      continue;
    }

    if (spot.place === 'sixth') {
      result.sixth = card;
    } else if (spot.place === 'bench') {
      result.bench.push(card);
    } else if (spot.place === 'reserve') {
      result.reserves.push(card);
    } else {
      result.starters.push({
        position: spot.place,
        index: counts[spot.place]++,
        card,
      });
    }
  }

  return result;
}
