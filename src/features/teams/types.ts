// GET /teams (the fields the app uses so far).
export type TeamFormat = 'points' | 'superstar' | 'draft' | 'auction_draft';

export type FantasyTeam = {
  id: number;
  name: string;
  format: TeamFormat;
  season_points: number | null;
  current_round_points: number | null;
  last_round_number?: number | null;
  last_round_points?: number | null;
  jersey: { pattern: string; primary_color: string; secondary_color: string | null; text_color: string | null };
  season: {
    id: number;
    current_round: { id: number; round_number: number; status: string } | null;
  };
};
