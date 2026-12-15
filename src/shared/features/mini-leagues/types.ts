// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import type { CupManager, CupTeam } from '@/shared/features/cup/types';

export type MiniManager = CupManager;
export type MiniTeam = CupTeam;

export type MiniResult = 'W' | 'D' | 'L';

// A seat in a mini league: who sits in it, with which team.
export type MiniMember = {
  seat: number;
  manager: MiniManager | null;
  team: MiniTeam | null;
  me: boolean;
};

export type MiniTableRow = {
  seat: number;
  rank: number;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  fpt: number;
  points: number;
  form: MiniResult[];
  // Swish paid for the place, once the mini league is over.
  reward: number;
};

export type MiniMatch = {
  home_seat: number;
  away_seat: number;
  // Live while its round is played, final once decided (null: not yet).
  home_score: number | null;
  away_score: number | null;
  live: boolean;
  final: boolean;
  round: number | null;
};

export type MiniLeg = {
  leg: number;
  round: number | null;
  round_status: 'upcoming' | 'locked' | 'finalized' | null;
  matches: MiniMatch[];
};

export type MiniLeague = {
  id: number;
  status: 'active' | 'finished';
  first_round: number;
  last_round: number;
  // The leg in play (1 to 6), null once over.
  leg: number | null;
  legs: number;
  round: number | null;
  round_id: number | null;
  round_status: 'upcoming' | 'locked' | 'finalized' | null;
  locks_at: string | null;
  members: MiniMember[];
  table: MiniTableRow[];
  my_seat: number | null;
  my_match: MiniMatch | null;
  champion_seat: number | null;
  // Only on the mini league's own page.
  schedule?: MiniLeg[];
};

export type MiniPrize = { place: number; swish: number; trophy: boolean };

export type MiniEntry = {
  id: number;
  slot: number;
  status: 'waiting' | 'playing';
  play_again: boolean;
  team: MiniTeam | null;
  mini_league_id: number | null;
  queued_at: string | null;
};

export type MiniChampion = {
  id: number;
  manager: MiniManager | null;
  team: MiniTeam | null;
  points: number;
  reward: number;
};

// GET /mini-leagues — the hub.
export type MiniLeaguesOverview = {
  season: {
    round: number | null;
    round_status: 'upcoming' | 'locked' | 'finalized' | null;
    // The draw right after round `after`, for mini leagues from `starts`
    // (null: too few rounds left this season).
    next_draw: { after: number; starts: number } | null;
  } | null;
  // How many a manager may play at once (2 for VIP).
  slots: number;
  entries: MiniEntry[];
  teams: MiniTeam[];
  leagues: MiniLeague[];
  // The last one the viewer finished this season, its final table.
  last: MiniLeague | null;
  waiting: number;
  record: { played: number; won: number };
  champions: MiniChampion[];
  prizes: MiniPrize[];
};

// GET /mini-leagues/{id}.
export type MiniLeagueDetail = MiniLeague & {
  schedule: MiniLeg[];
  prizes: MiniPrize[];
};
