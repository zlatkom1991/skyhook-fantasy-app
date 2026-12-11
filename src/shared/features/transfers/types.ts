// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import type { DraftPosition } from '@/shared/features/draft/types';
import type { EuroleagueTeam } from '@/shared/features/euroleague-teams/types';
import type { AvailablePlayer } from '@/shared/features/players/types';

export type TransferPlanStatus =
  'pending' | 'executed' | 'failed' | 'not_tried';
export type TransferMoveStatus =
  'pending' | 'done' | 'skipped' | 'failed' | 'not_tried';
// Why a move didn't go through.
export type TransferMoveReason =
  'taken' | 'not_on_roster' | 'budget' | 'positions' | 'unavailable';

// One side of a move: a player, or — a coach move — the coach by his
// club (`id` the club's).
export type TransferPlayer = {
  kind?: 'player' | 'coach';
  id: number;
  name: string;
  position: DraftPosition | null;
  secondary_position: DraftPosition | null;
  // A Draft Classic penalty player (0 CR, −10 FPT a round).
  is_penalty?: boolean;
  club_code?: string | null;
};

export type TransferMove = {
  position: number;
  sell: TransferPlayer;
  buy: TransferPlayer;
  is_mandatory: boolean;
  status: TransferMoveStatus;
  reason: TransferMoveReason | null;
  // Taken: the team that got the player first.
  reason_team: { id: number; name: string } | null;
  // What it brought back and cost, once done.
  sell_price: number | null;
  buy_price: number | null;
};

export type TransferPlan = {
  id: number;
  // 1 is tried first.
  priority: number;
  status: TransferPlanStatus;
  moves: TransferMove[];
};

// GET /teams/{team}/transfer-plans — the coming round's window and plans,
// or a processed round's (`round_id`) with how each went.
export type TransferOverview = {
  window: {
    round: { id: number; round_number: number; locks_at: string } | null;
    processing_at: string | null;
    open: boolean;
    // The round being played: transfers are between rounds only, so the
    // window stays shut until it's over.
    round_under_way?: { id: number; round_number: number } | null;
    // Moves a plan may hold this round (0: no transfers).
    limit: number;
    max_plans: number;
    budget: number;
  };
  round: { id: number; round_number: number } | null;
  // The round's processing: where the team went (1 = first).
  run: { processed_at: string; place: number | null; teams: number } | null;
  processed_rounds: { id: number; round_number: number | null }[];
  plans: TransferPlan[];
};

// A move as it's sent: a player for a player, or a coach (a club) for
// a coach; mandatory or not.
export type PlanMoveInput = {
  sell_player_id?: number;
  buy_player_id?: number;
  sell_coach_id?: number;
  buy_coach_id?: number;
  is_mandatory: boolean;
};

// POST /teams/{team}/transfer-plans/check — every outcome named by its
// moves (1-based): the mandatory ones alone, all, then those that fail.
export type PlanCheck = {
  valid: boolean;
  budget: number;
  worst_budget: number;
  outcomes: {
    moves: number[];
    budget: number;
    budget_ok: boolean;
    positions_ok: boolean;
  }[];
};

// A free player, in the players list's shape (form, popularity, the
// coming round's game, the price trend).
// The market's player: one another team of the league has comes with
// that team (`owner`), shown taken. Null: free to bring in.
export type MarketPlayer = AvailablePlayer & {
  owner?: { team_id: number; name: string } | null;
};

// One of the team's own, likewise, with what selling him brings back.
export type RosterSale = AvailablePlayer & {
  purchase_price: number | null;
  sell_value: number;
};

// A coach on the market, by his club, as the coach list shows him: the
// coming round's game with its win / loss coefficients, form, price.
export type MarketCoach = EuroleagueTeam;

// GET /teams/{team}/transfer-market
export type TransferMarket = {
  budget: number;
  players: MarketPlayer[];
  roster: RosterSale[];
  // When the league picks coaches: the free ones, and the team's own
  // with what he'd sell for.
  coaches?: MarketCoach[];
  coach?:
    | (MarketCoach & {
        purchase_price: number | null;
        sell_value: number;
      })
    | null;
};

// GET /leagues/{league}/transfers — the transfers made, in processing order.
export type LeagueTransfers = {
  rounds: { id: number; round_number: number | null }[];
  round: { id: number; round_number: number | null } | null;
  teams: {
    order: number;
    team: { id: number; name: string; manager: string | null; mine: boolean };
    // Credits before and after the processing.
    budget_before: number | null;
    budget_after: number | null;
    moves: {
      sell: TransferPlayer;
      buy: TransferPlayer;
      // What the one sold brought back, what the one bought cost.
      sell_price: number | null;
      buy_price: number | null;
    }[];
  }[];
};
