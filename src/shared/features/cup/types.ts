// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import type { Badge } from '@/shared/features/profile/types';
import type { Jersey } from '@/shared/features/teams/types';

export type CupManager = {
  username: string | null;
  avatar_url: string | null;
  avatar_frame: string | null;
  vip: boolean;
  country: string | null;
  badges: Badge[];
};

export type CupTeam = { id: number; name: string; jersey: Jersey };

export type CupSide = {
  manager: CupManager;
  team: CupTeam | null;
  // Live while the round is played, final once settled (null: none yet).
  score: number | null;
};

export type CupTie = {
  cup_round: number;
  game_round: number;
  // How many were left in that Cup round (8 = the quarter-finals).
  left: number;
  home: CupSide;
  // Null: a bye.
  away: CupSide | null;
  winner: 'home' | 'away' | null;
  decided_by: 'score' | 'captain' | 'season' | 'coin' | 'bye' | null;
  // Which side is the viewer's (in their own ties).
  mine?: 'home' | 'away';
};

// GET /cup — the Cup page.
export type CupOverview = {
  cup: {
    id: number;
    status: 'pending' | 'running' | 'finished';
    draw_round: number;
    start_round: number;
    final_round: number | null;
    rounds: number;
    size: number;
    entrants: number;
    left: number;
    current_round: number;
    // The draw round before the draw, then the Cup round's game round.
    game_round: number | null;
    round_id: number | null;
    round_status: 'upcoming' | 'locked' | 'finalized' | null;
    locks_at: string | null;
    seed: string | null;
    requires_activity: boolean;
    champion: CupManager | null;
    // Teams can still be picked.
    open: boolean;
  } | null;
  me: {
    in: boolean;
    reason: 'no_team' | 'inactive' | 'not_drawn' | null;
    team: CupTeam | null;
    teams: (CupTeam & { season_points: number })[];
    rank: number | null;
    // How many get a bye in Cup round 1.
    bye_cut: number;
    bye: boolean | null;
    tie: CupTie | null;
    path: CupTie[];
    out_round: number | null;
    finish: number | null;
    reward: number;
    ties_won: number;
  } | null;
  final_stages: {
    cup_round: number;
    game_round: number;
    left: number;
    ties: CupTie[];
  }[];
  rewards: { stage: number; swish: number }[];
};
