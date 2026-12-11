// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import type { PlayerStatus } from '@/shared/features/players/types';
import type {
  CoachTactic,
  CoachTacticStanding,
} from '@/shared/features/lineup/coach-tactics';
import type { RoundGame } from '@/shared/features/roster/types';
import type {
  BoostCard,
  Formation,
  LineupSlotType,
  TraitCard,
} from '@/shared/features/lineup/types';
import type { PlayerPosition } from '@/shared/features/players/types';
import type {
  CoachSuit,
  CourtTheme,
  Jersey,
  RoundStatus,
  TeamFormatValue,
} from '@/shared/features/teams/types';

// GET /teams/{team}/rounds — every round of the team's season up to the
// current one, newest first. `points` is null until the round is
// finalized (or when the team had no lineup in it).
export type TeamRound = {
  id: number;
  round_number: number;
  status: RoundStatus;
  points: number | null;
  // A finished round, your own team: its place among the global league's
  // teams that scored in it, how many, and their average.
  rank?: number | null;
  teams?: number | null;
  average?: number | null;
};

// The team's season in a few numbers (GET /teams/{team}/rounds, season).
export type TeamSeasonTotals = {
  captain_points: number;
  trait_points: number;
  coach_points: number;
  transfers: number;
};

export type RoundHistorySlot = {
  player_id: number;
  slot: LineupSlotType;
  is_captain: boolean;
  is_extra_captain?: boolean;
  is_sixth_man: boolean;
  trait_cards: TraitCard[];
  // Null when the player didn't play that round (no stat line) — not 0.
  points: number | null;
  postponed: boolean;
  // Still to play this round: their game ahead and price, as a card
  // shows them before tip-off.
  round_game?: RoundGame | null;
  credits?: number | null;
  // His game is being played right now.
  playing?: boolean;
  // Superstar: past his rounds, he scored nothing that round.
  exhausted?: boolean;
  player: {
    id: number;
    name: string;
    position: PlayerPosition | null;
    secondary_position?: PlayerPosition | null;
    // The number on his shirt ("0" and "00" differ); null until synced.
    jersey_number?: string | null;
    // A Draft Classic penalty player (0 CR, −10 FPT a round).
    is_penalty?: boolean;
    // As he is now (not as he was in that round).
    status?: PlayerStatus;
    is_hot?: boolean;
    euroleague_team: { id: number; name: string; code: string };
  };
};

// One play of a lineup player, from the live feed (newest first).
export type LivePlay = {
  id: number;
  quarter: number;
  clock: string | null;
  // The feed's code: 2FGM, 3FGA, RV (foul drawn), …
  play_type: string;
  // What it did to his PIR.
  pir: number;
  // What that is worth to the team where he sits.
  points: number;
  // What his picks made of it — the captaincy (his points again) and his
  // trait cards, as his card splits them (null: none counts this play),
  // and which ('captain', 'extra_captain' or a card).
  trait_points: number | null;
  traits: string[];
  // His points so far in the round, this play included.
  total: number;
  player: { id: number; name: string | null; club_code: string | null };
  is_captain: boolean;
};

// RoundScoreResult::toArray() as persisted at finalization.
export type RoundScoreBreakdown = {
  starter_points?: number;
  captain_bonus?: number;
  boost_multiplier_applied?: number | null;
  trait_bonus_points?: number;
  coach_points?: number | null;
  // What the coach's tactic added — never doubled by Mastermind.
  coach_tactic_points?: number | null;
  total_points?: number;
};

// GET /teams/{team}/rounds/{round}/history — read-only.
export type RoundHistory = {
  round: { id: number; round_number: number; status: RoundStatus };
  formation: Formation | null;
  boost_card_activated: BoostCard | null;
  points: number | null;
  breakdown: RoundScoreBreakdown | null;
  // The team's season total through this round, inclusive.
  season_points: number;
  // The team's current coach (the API keeps no coach history) — their
  // points that round are breakdown.coach_points.
  coach: {
    id: number;
    name: string;
    code: string;
    // Null until one of the club's games has been synced.
    coach_name: string | null;
  } | null;
  // What each captain/trait card earned that round.
  trait_outcomes: TraitOutcome[];
  slots: RoundHistorySlot[];
  // A finished round at a glance; null while it's still on.
  summary?: RoundSummary | null;
  // The transfers made for the round, once it has started (while it's on
  // too, those in with their points so far); null before.
  transfers?: RoundSummary['transfers'] | null;
  // The coach's tactic and where it stands; null without one.
  coach_tactic?: (CoachTacticStanding & { tactic: CoachTactic }) | null;
  // Another team's round (public): the viewer's own team in the same
  // mode (the one asked for, else their first), with its points that
  // round, and all of theirs in that mode to pick from — null without one.
  viewer?: {
    team_id: number;
    name: string;
    points: number;
    teams?: { team_id: number; name: string }[];
  } | null;
};

export type RoundSummary = {
  // The team's place that round in its global league (null outside
  // one), among `teams` that scored, and their average.
  rank: number | null;
  teams: number;
  average: number | null;
  // The regular bench's points that didn't count (it scores half).
  bench_left: number;
  // The most these players could have scored, at best lineup, captain
  // and traits; null for rounds scored by the old trait rules.
  max_points: number | null;
  // The transfers made for the round; those in, with their points.
  transfers: {
    in: { player_id: number; name: string; points: number | null }[];
    out: { player_id: number; name: string }[];
  };
};

export type TraitOutcome = {
  // 'captain' or a trait card.
  trait: string;
  player_id: number;
  points: number;
  team_leader: boolean | null;
  league_leader: boolean | null;
};

// GET /teams/{team}/public — any team as other managers see it: who runs
// it, its look, its global rank and points, and its finished rounds
// (newest first). Never its current round, budget, transfers or leagues.
export type PublicTeam = {
  id: number;
  name: string;
  // Null for a team without a mode (older ones).
  format: TeamFormatValue | null;
  // A draft team's league (its draft shows the team before round one).
  draft_league_id?: number | null;
  manager: string | null;
  // As the manager box over a lineup shows them.
  manager_info?: {
    username: string | null;
    avatar_url: string | null;
    country: { iso_code: string; name: string } | null;
  };
  jersey: Jersey;
  coach_suit: CoachSuit;
  court: CourtTheme;
  season_points: number | null;
  rank: number | null;
  teams_count: number | null;
  rounds: TeamRound[];
};
