// GET /teams (the fields the app uses so far).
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

// GET /teams/{id}: the team page's extras.
export type TeamDetail = FantasyTeam & {
  court: string;
  budget_remaining: number | null;
  season: FantasyTeam['season'] & {
    current_round_id: number | null;
    // live: a game of the round is on, and every lineup holds till it ends.
    current_round: { id: number; round_number: number; status: RoundStatus; locks_at: string; live?: boolean } | null;
  };
};
