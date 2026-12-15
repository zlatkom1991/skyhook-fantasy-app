// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import type { ChallengeRecord } from '@/shared/features/challenges/types';
/** A showcase badge: an achievement and the tier reached (1–3). */
export type Badge = { key: string; tier: number };

export type AchievementProgress = {
  key: string;
  /** 0 = not earned yet; 1 bronze, 2 silver, 3 gold. */
  tier: number;
  count: number;
  thresholds: [number, number, number];
  /** What the next tier needs; null once gold. */
  next: number | null;
  rewards: [number, number, number];
  /** Tier => when it was reached. */
  earned_at: Record<string, string>;
};

// One time a trophy was won: what's known of it depends on the kind.
export type TrophyWin = {
  season: string | null;
  league?: { id: number; name: string } | null;
  team?: { id: number; name: string } | null;
  // A month's league win: "2026-11".
  month?: string | null;
  round?: number | null;
  points?: number | null;
  // The Cup's field.
  entrants?: number | null;
  // A mini league won: its number.
  mini_league?: number | null;
};

export type TrophyKind = {
  key: string;
  metal: 'gold' | 'silver' | 'bronze';
  count: number;
  // Newest first.
  wins: TrophyWin[];
};

export type ProfileRound = {
  round_number: number;
  points: number;
  /** Place among every team scored that round. */
  rank: number;
  teams: number;
};

export type ProfileTeam = {
  id: number;
  name: string;
  format: 'points' | 'draft' | 'auction_draft' | 'superstar';
  season: string | null;
  season_status: string | null;
  points: number;
  league: { id: number; name: string; is_global: boolean } | null;
  rank: number | null;
  teams_count: number | null;
  rounds: ProfileRound[];
};

export type ProfilePlayerPick = {
  id: number;
  name: string;
  club: string | null;
  times: number;
} | null;

export type ManagerProfile = {
  manager: {
    id: number;
    username: string;
    avatar_url: string | null;
    // Their own cover over the profile's top (missing from an older API).
    cover_url?: string | null;
    vip?: boolean;
    country: { name: string; iso_code: string } | null;
    favorite_club: {
      id: number;
      code: string;
      name: string;
      color: string | null;
      secondary_color: string | null;
    } | null;
    joined_at: string | null;
    cosmetics: {
      avatar_frame: string | null;
      profile_theme: string | null;
      league_box: string | null;
    };
  };
  showcase: Badge[];
  totals: {
    seasons: number;
    teams: number;
    teams_by_format: Record<string, number>;
    points: number;
    rounds: number;
    average: number | null;
    best_round: {
      points: number;
      round_number: number;
      season: string;
      team: string;
    } | null;
    captain: { hits: number; rounds: number; rate: number | null };
    big_rounds: number;
    trait_hits: number;
    boosters: number;
    mastermind: number;
    leagues: number;
  };
  teams: ProfileTeam[];
  traits: {
    trait: string;
    used: number;
    points: number;
    best: number;
    hits: number;
  }[];
  boosters: { card: string; used: number; rounds: number[] }[];
  coach: {
    points: number;
    tactic_points: number;
    rounds: number;
    mastermind: number;
    favorite_tactic: { tactic: string; times: number } | null;
    best_coach: { club: string; name: string | null; points: number } | null;
  };
  favorites: {
    most_bought: ProfilePlayerPick;
    most_captained: ProfilePlayerPick;
    most_used: ProfilePlayerPick;
    formation: { formation: string; times: number } | null;
  };
  achievements: AchievementProgress[];
  // Every trophy won, by kind, the hardest first (missing from an
  // older API).
  trophies?: TrophyKind[];
  // Round challenges (missing from an older API).
  challenges?: ChallengeRecord;
};

export type ProfileImageKind = 'avatar' | 'cover';

export type ProfileImages = {
  avatar_url: string | null;
  cover_url: string | null;
};
