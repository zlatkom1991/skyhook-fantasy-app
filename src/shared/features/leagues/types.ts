// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import type { Badge } from '@/shared/features/profile/types';
import type { DraftSettings } from './draft-settings';
import type {
  Jersey,
  LeagueFormatValue,
  RoundStatus,
} from '@/shared/features/teams/types';

export type LeagueVisibility = 'public' | 'private';

export type League = {
  id: number;
  name: string;
  description: string | null;
  format: LeagueFormatValue;
  visibility: LeagueVisibility;
  is_global: boolean;
  is_vip?: boolean;
  owner: { username: string } | null;
  teams_count?: number;
  // How many teams it takes at most (the global league's is huge).
  max_teams?: number;
  invite_code?: string;
  // A Draft Classic league's rules; null for other formats.
  settings?: DraftSettings | null;
};

// GET /leagues/{league} — a league and its table.
export type LeagueStandingsRow = {
  // By season points among the league's teams.
  rank: number | null;
  team: {
    id: number;
    name: string;
    manager: string | null;
    // The manager's showcase medals (missing from an older API).
    badges?: Badge[];
    // The manager is VIP (their tag goes before the medals).
    vip?: boolean;
    // The manager's row look from the shop (a league box key).
    league_box?: string | null;
    // The manager's face: picture, frame (a shop key) and country (ISO).
    avatar_url?: string | null;
    avatar_frame?: string | null;
    country?: string | null;
    jersey: Jersey;
  };
  // One of the viewer's own teams.
  mine: boolean;
  // Season points, or the picked round's.
  points: number;
  // With the season total: points in the last finished round (null if
  // it didn't play).
  round_points: number | null;
  // The season total while a round is under way: that round's points so
  // far, in the total (null otherwise).
  live_points?: number | null;
  // The last finished rounds' points, oldest first (season total only).
  form?: number[] | null;
};

export type LeagueStandings = {
  league: {
    id: number;
    name: string;
    description: string | null;
    format: LeagueFormatValue;
    visibility: LeagueVisibility;
    is_global: boolean;
    is_vip?: boolean;
    // Swish for a round's top places (the VIP league only).
    vip_rewards?: Record<string, number> | null;
    // A country's league; null otherwise.
    country?: { iso_code: string; name: string } | null;
    owner: string | null;
    teams_count: number;
    max_teams: number;
    // Only for the league's creator.
    invite_code: string | null;
    // Runs the league: a draft league's rules are theirs to change.
    is_admin?: boolean;
    // A Draft Classic league's rules; null for other formats.
    settings?: DraftSettings | null;
    // Test tools are on (local development only).
    dev_tools?: boolean;
  };
  // The rounds the table can switch to, newest first: the one under way
  // (live) and the finished ones.
  rounds: { id: number; round_number: number; live?: boolean }[];
  // The round under way: the table counts its points so far, provisional
  // until it's over. Null otherwise.
  live_round?: { id: number; round_number: number } | null;
  // The round shown, or null for the season total.
  round: { id: number; round_number: number } | null;
  last_round_number: number | null;
  // The rounds behind each row's form, with the league's average in each.
  form_rounds?: { round_number: number; average: number }[];
  // How many teams match the search (all of them without one), and which
  // page of them this is (per_page rows each).
  matches: number;
  page: number;
  per_page: number;
  last_page: number;
  // The rows shown: that page of the search's matches, best first.
  standings: LeagueStandingsRow[];
  // The viewer's own teams in the league, wherever they stand.
  my_standings: LeagueStandingsRow[];
};

// GET /leagues/{league}/h2h — a Head-to-Head league's table and one
// round's pairings.
export type H2hTeam = {
  id: number;
  name: string;
  manager: string | null;
  badges?: Badge[];
  vip?: boolean;
  avatar_url?: string | null;
  avatar_frame?: string | null;
  country?: string | null;
  mine: boolean;
  jersey: Jersey;
};

export type H2hSide = {
  team: H2hTeam;
  // Live while the round is on, final once it's done; null before.
  points: number | null;
};

export type H2hLeague = {
  standings: {
    rank: number;
    team: H2hTeam;
    wins: number;
    draws: number;
    losses: number;
    // A point per win.
    points: number;
    // Fantasy points over the league's rounds (the first tie-break).
    fpt: number;
  }[];
  // Every round the league plays, in order.
  rounds: { id: number; round_number: number; status: RoundStatus }[];
  // The round shown (the current one by default).
  round: { id: number; round_number: number; status: RoundStatus } | null;
  // Away null: a bye.
  matchups: { home: H2hSide; away: H2hSide | null }[];
};
