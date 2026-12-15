// GET /teams (the fields the app uses so far).
import type { TeamLeague } from '@/shared/features/teams/types';

export type TeamFormat = 'points' | 'superstar' | 'draft' | 'auction_draft';

export type RoundStatus = 'upcoming' | 'locked' | 'finalized';

export type Jersey = {
  pattern: 'solid' | 'stripes' | 'halves' | 'hoops' | 'sleeve_contrast';
  primary_color: string;
  secondary_color: string | null;
  text_color: string | null;
};

export type FantasyTeam = {
  id: number;
  name: string;
  format: TeamFormat;
  season_points: number | null;
  current_round_points: number | null;
  last_round_number?: number | null;
  last_round_points?: number | null;
  jersey: Jersey;
  season: {
    id: number;
    current_round: { id: number; round_number: number; status: RoundStatus } | null;
  };
};

// The coach's suit colors: each one, when null, follows the jersey.
export type CoachSuit = { suit_color: string | null; tie_color: string | null; pocket_color: string | null };

// GET /teams/{id}: the team page's extras.
export type TeamDetail = FantasyTeam & {
  court: string;
  coach_suit?: CoachSuit;
  // Classic: this round's transfers so far and its limit (null: none).
  transfers: { used: number; limit: number | null } | null;
  budget_remaining: number | null;
  // Its leagues and its place in each (a draft team: the one it was drafted in).
  leagues?: TeamLeague[];
  season: FantasyTeam['season'] & {
    current_round_id: number | null;
    // live: a game of the round is on, and every lineup holds till it ends.
    current_round: { id: number; round_number: number; status: RoundStatus; locks_at: string; live?: boolean } | null;
  };
};
