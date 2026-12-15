// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import type { Badge } from '@/shared/features/profile/types';
import type { Jersey } from '@/shared/features/teams/types';

export type DuelDivision =
  'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond' | 'legend';

export type DuelKind = 'quick' | 'open' | 'rival';

export type DuelStatus = 'queued' | 'open' | 'matched' | 'settled' | 'refunded';

export type DuelStake = 0 | 25 | 50 | 100;

// A manager in a duel: their face, showcase and division.
export type DuelManager = {
  username: string | null;
  avatar_url: string | null;
  avatar_frame: string | null;
  vip: boolean;
  country: string | null;
  badges: Badge[];
  division: DuelDivision;
  points: number;
};

export type DuelTeam = { id: number; name: string; jersey: Jersey };

// One of the viewer's duels this round, from their side.
export type MyDuel = {
  id: number;
  kind: DuelKind;
  status: DuelStatus;
  stake: number;
  mine: { team: DuelTeam | null; score: number | null };
  // Null while nobody has taken it.
  opponent: {
    manager: DuelManager;
    team: DuelTeam | null;
    score: number | null;
  } | null;
  result: 'win' | 'loss' | 'draw' | null;
  // Division points it brought (once settled).
  points: number | null;
  cancellable: boolean;
};

// GET /duels — the duels page.
export type DuelsOverview = {
  // The explainer still opens by itself (not seen on this account yet).
  intro: boolean;
  round: {
    id: number;
    round_number: number;
    status: 'upcoming' | 'locked' | 'finalized';
    locks_at: string;
    // Still takes duels (before its lock).
    open: boolean;
  } | null;
  me: {
    division: DuelDivision;
    points: number;
    next: { division: DuelDivision; points: number } | null;
    rank: number;
    wins: number;
    draws: number;
    losses: number;
    streak: number;
    best_streak: number;
    swish_net: number;
  } | null;
  limit: { used: number; max: number } | null;
  duels: MyDuel[];
  teams: (DuelTeam & { season_points: number; duels: number })[];
  board: {
    id: number;
    stake: number;
    manager: DuelManager;
    team: DuelTeam | null;
  }[];
  // Quick duels waiting, by stake ("50": 3).
  waiting: Record<string, number>;
  balance: number;
};
