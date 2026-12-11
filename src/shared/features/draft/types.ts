// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import type { Jersey } from '@/shared/features/teams/types';

export type DraftStatus = 'scheduled' | 'in_progress' | 'paused' | 'completed';
export type DraftOrderMode = 'random' | 'manual';
export type DraftPosition = 'guard' | 'forward' | 'center';

export type DraftTeam = {
  id: number;
  name: string;
  manager: string | null;
  // The manager is VIP.
  vip?: boolean;
  mine: boolean;
  autodraft: boolean;
  // What's left of the league's budget after its picks.
  budget_left: number;
  jersey: Jersey;
};

export type DraftPick = {
  pick_number: number;
  round: number;
  team_id: number;
  price: number;
  // The team's budget once this pick was paid.
  budget_left: number;
  is_autopick: boolean;
  player: {
    id: number;
    name: string;
    position: DraftPosition;
    secondary_position: DraftPosition | null;
    jersey_number?: string | null;
    club: string | null;
    // A Draft Classic penalty player (0 CR, −10 FPT a round).
    is_penalty?: boolean;
    // The club's short code (e.g. "PAO").
    club_code: string | null;
  } | null;
  // A coach, picked by their club.
  coach: {
    id: number;
    name: string;
    coach_name: string | null;
    club_code: string | null;
  } | null;
};

export type DraftQueueEntry = { player_id: number } | { coach_id: number };

// One of the viewer's own teams in the draft.
export type MyDraftTeam = {
  team_id: number;
  budget_left: number;
  open_positions: Record<DraftPosition, number>;
  needs_coach: boolean;
  // What the coach's slot is kept at: the cheapest coach still free.
  coach_floor: number;
  slots_left: number;
  queue: DraftQueueEntry[];
};

// GET /leagues/{league}/draft — null until the admin sets it up.
export type DraftState = {
  status: DraftStatus;
  order_mode: DraftOrderMode;
  scheduled_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  current_pick: number;
  total_picks: number;
  rounds: number;
  // The league's rules the room lays out by: players per roster, whether
  // a coach is picked, the budget each team starts with.
  roster_size: 10 | 13;
  coach: boolean;
  budget: number;
  pick_deadline_at: string | null;
  // The pick's time left on the clock (night excluded), or what was left
  // when the admin paused.
  seconds_left: number | null;
  on_the_clock_team_id: number | null;
  is_admin: boolean;
  // In pick order once it's set; the league's teams before.
  teams: DraftTeam[];
  picks: DraftPick[];
  my_teams: MyDraftTeam[];
};

export type PoolPlayer = {
  id: number;
  name: string;
  position: DraftPosition;
  secondary_position: DraftPosition | null;
  jersey_number?: string | null;
  club: { id: number; name: string } | null;
  price: number;
  avg_fpt: number | null;
  // Missing from an older API.
  status?: 'active' | 'injured' | 'doubtful' | 'inactive';
  // On fire lately (PlayerFormService::isHot).
  is_hot?: boolean;
};

// A coach, by their club.
export type PoolCoach = {
  id: number;
  name: string;
  coach_name: string | null;
  price: number;
};

export type DraftPool = { players: PoolPlayer[]; coaches: PoolCoach[] };

// GET /drafts/live — a draft under way in one of the viewer's leagues.
export type LiveDraft = {
  league_id: number;
  league_name: string;
  status: 'in_progress' | 'paused';
  // One of the viewer's teams is on the clock.
  my_turn: boolean;
  current_pick: number;
};
