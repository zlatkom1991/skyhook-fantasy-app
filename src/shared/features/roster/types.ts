// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import type {
  CoachTactic,
  CoachTacticForecast,
  CoachTacticStanding,
} from '@/shared/features/lineup/coach-tactics';
import type { EuroleagueTeam } from '@/shared/features/euroleague-teams/types';
import type { PlayerPosition, PlayerStatus } from '@/shared/features/players/types';

export type RosterPlayer = {
  id: number;
  team_id: number;
  purchase_price: number | null;
  acquired_at: string;
  released_at: string | null;
  // Set only when the roster was fetched with a round_id — whether this
  // player's own game in that round has already tipped off (can't be
  // moved to a different slot/captain this round if so). Null otherwise.
  locked: boolean | null;
  // Set only when the roster was fetched with a round_id — whether this
  // player's game this round was marked postponed (can't be captain or
  // hold a trait card for this round if so). Null otherwise.
  postponed: boolean | null;
  // One who has played, between game days: where he stood in the saved
  // lineup — he may go back to it (in the lineup, his captaincy, his
  // cards), as the API allows; set by rosterById from the saved lineup.
  saved?: { in: boolean; picks: string[] };
  // This player's fantasy points for the round the roster was fetched
  // with, once they've played it (or it was postponed — a frozen score
  // still counts). Null otherwise, including with no round_id — show
  // their price instead then (see PitchPlayerCard).
  round_points: number | null;
  // Superstar: rounds he still has this season, this one included
  // (null for other modes).
  rounds_left?: number | null;
  // A round's view: past his rounds, he scored nothing that round.
  exhausted?: boolean;
  // His counts this round in the trait cards' categories (points,
  // rebounds, assists, steals, blocks, three_pm) — null before he plays.
  round_stats?: Record<string, number> | null;
  // Also only with a round_id: this round's price, and the player's game
  // this round — which day of the round (1-3), home/away and opponent.
  // Null when unknown or the club has no game; absent on players staged
  // in the editor but not saved yet.
  credits?: number | null;
  // Also only with a round_id: what selling him now brings back — half
  // of a price rise since buying, the whole of a drop.
  sell_price?: number | null;
  round_game?: RoundGame | null;
  player: {
    id: number;
    name: string;
    position: PlayerPosition | null;
    // A two-position player's other position (G/F, F/C).
    secondary_position?: PlayerPosition | null;
    // The number on his shirt ("0" and "00" differ); null until synced.
    jersey_number?: string | null;
    // A Draft Classic penalty player (0 CR, −10 FPT a round).
    is_penalty?: boolean;
    status: PlayerStatus;
    // On fire lately (PlayerFormService::isHot).
    is_hot?: boolean;
    euroleague_team: {
      id: number;
      name: string;
      // EuroLeague TV code (e.g. "RMA") — short enough for a jersey; see
      // components/team/jersey-badge.tsx.
      code: string;
    };
  };
};

// `purchase_price` is what was actually paid for the currently-selected
// coach (distinct from `price`, which is only set when the roster-editor's
// coach picker is browsing with season/round context).
export type Coach =
  | (EuroleagueTeam & { purchase_price: number | null } & CoachRoundFields)
  | null;

// Only when the roster was fetched with a round_id — the coach card's
// round info, mirroring a player's: this round's coach price, the club's
// game, whether it has tipped off, and the coach's points once it has.
// Absent on a coach picked in the editor but not saved yet.
export type CoachRoundFields = {
  credits?: number | null;
  // What dropping the coach now brings back (as a player's sell_price).
  sell_price?: number | null;
  round_game?: RoundGame | null;
  locked?: boolean;
  round_points?: number | null;
  // Before tip-off: each tactic from the season so far (null without
  // history). After: where each one stands in the game.
  tactic_forecast?: Partial<Record<CoachTactic, CoachTacticForecast>> | null;
  tactics?: Partial<Record<CoachTactic, CoachTacticStanding>> | null;
  // Superstar: his rounds left this season, this one included.
  rounds_left?: number | null;
};

export type RosterResponse = {
  players: RosterPlayer[];
  coach: Coach;
};

export type RoundGame = {
  day: number;
  is_home: boolean;
  opponent: { id: number; name: string; code: string };
  // When it tips off (missing from an older API).
  tip_off_at?: string;
};
