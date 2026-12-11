// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import type { DraftPosition } from '@/shared/features/draft/types';
import type { AvailablePlayer } from '@/shared/features/players/types';
import type {
  MarketCoach,
  MarketPlayer,
  PlanMoveInput,
  RosterSale,
  TransferMarket,
  TransferPlan,
  TransferPlayer,
} from './types';

// A move being edited: who's sold, who comes in (not picked yet: null).
// A coach is minus his club's id, so players and coaches share one map.
export type DraftMove = {
  sellId: number;
  buyId: number | null;
  mandatory: boolean;
};

// A player the editor can show, in the players list's shape, and what
// he's worth to the plan: what he sells for (the roster) or costs (the
// market). A plan's player not in either has only what the plan names.
export type KnownPlayer = AvailablePlayer & {
  value: number | null;
  // A coach (minus his club's id): his club, as the coach list shows it.
  coach?: MarketCoach;
};

/** A plan's side as an editor id: a coach is minus his club's id. */
export function assetId(side: TransferPlayer): number {
  return side.kind === 'coach' ? -side.id : side.id;
}

export function movesOf(plan: TransferPlan | undefined): DraftMove[] {
  return (plan?.moves ?? []).map((move) => ({
    sellId: assetId(move.sell),
    buyId: assetId(move.buy),
    mandatory: move.is_mandatory,
  }));
}

/** The moves ready to send: those with a player picked to come in. */
export function toInput(moves: DraftMove[]): PlanMoveInput[] {
  return moves
    .filter((move) => move.buyId !== null)
    .map((move) =>
      move.sellId < 0
        ? {
            sell_coach_id: -move.sellId,
            buy_coach_id: -(move.buyId as number),
            is_mandatory: move.mandatory,
          }
        : {
            sell_player_id: move.sellId,
            buy_player_id: move.buyId as number,
            is_mandatory: move.mandatory,
          },
    );
}

export function isComplete(moves: DraftMove[]): boolean {
  return moves.length > 0 && moves.every((move) => move.buyId !== null);
}

/**
 * Every player the editor may show, by id: the roster (at its sell
 * value), the market (at its price) and the plans' own players.
 */
/** A coach as the editor shows him: a "player" with no position. */
function coachAsPlayer(coach: MarketCoach, value: number): KnownPlayer {
  return {
    id: -coach.id,
    name: coach.coach_name ?? coach.name,
    position: null,
    secondary_position: null,
    status: 'active',
    euroleague_team: { id: coach.id, name: coach.name, code: coach.code ?? '' },
    price: coach.price,
    buy_locked: null,
    avg_fpt: coach.avg_points ?? null,
    form: coach.form ?? null,
    value,
    coach,
  };
}

export function knownPlayers(
  roster: RosterSale[],
  market: MarketPlayer[],
  plans: TransferPlan[],
  coaches: MarketCoach[] = [],
  ownCoach: TransferMarket['coach'] = null,
): Map<number, KnownPlayer> {
  const known = new Map<number, KnownPlayer>();
  for (const plan of plans) {
    for (const move of plan.moves) {
      for (const player of [move.sell, move.buy]) {
        known.set(assetId(player), {
          id: assetId(player),
          name: player.name,
          position: player.position,
          secondary_position: player.secondary_position,
          is_penalty: player.is_penalty,
          status: 'active',
          euroleague_team: { id: 0, name: '', code: player.club_code ?? '' },
          price: null,
          buy_locked: null,
          value: null,
        });
      }
    }
  }
  for (const player of market) {
    known.set(player.id, { ...player, value: player.price });
  }
  for (const row of roster) {
    known.set(row.id, { ...row, value: row.sell_value });
  }
  for (const coach of coaches) {
    known.set(-coach.id, coachAsPlayer(coach, coach.price ?? 0));
  }
  if (ownCoach) {
    known.set(-ownCoach.id, coachAsPlayer(ownCoach, ownCoach.sell_value));
  }

  return known;
}

/**
 * The budget if every picked move goes through — `except` left out, for
 * pricing a replacement for that move.
 */
export function budgetAfterAll(
  budget: number,
  moves: DraftMove[],
  known: Map<number, KnownPlayer>,
  except: number | null = null,
): number {
  let total = budget;
  moves.forEach((move, index) => {
    if (index === except || move.buyId === null) {
      return;
    }
    total += known.get(move.sellId)?.value ?? 0;
    total -= known.get(move.buyId)?.value ?? 0;
  });

  return Math.round(total * 10) / 10;
}

/**
 * The roster's positions if the plan goes through in full (each player
 * by his main position; a coach doesn't count).
 */
export function positionsAfter(
  roster: RosterSale[],
  moves: DraftMove[],
  known: Map<number, KnownPlayer>,
): Record<DraftPosition, number> {
  const counts: Record<DraftPosition, number> = {
    guard: 0,
    forward: 0,
    center: 0,
  };
  const swaps = new Map(moves.map((move) => [move.sellId, move.buyId]));
  for (const row of roster) {
    const id = swaps.get(row.id) ?? row.id;
    const position = known.get(id)?.position;
    if (position) {
      counts[position] += 1;
    }
  }

  return counts;
}
