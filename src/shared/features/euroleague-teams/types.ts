// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import type { CoachTactic } from '@/shared/features/lineup/types';
import type {
  PriceOutlook,
  PriceStory,
  UpcomingGame,
} from '@/shared/features/players/types';

// `price` is present only when the request carries season_id + round_id —
// see App\Services\EuroleagueTeam\EuroleagueTeamService.
export type EuroleagueTeam = {
  id: number;
  name: string;
  // The club's EuroLeague code (e.g. "MAD") — absent in older fixtures.
  code?: string | null;
  coach_name: string | null;
  price: number | null;
  // With season + round context: the club's power rank going into the
  // round, and its game in it as a coach pick (see CoachOutlook).
  power_rank?: number | null;
  coach_outlook?: CoachOutlook | null;
  // Also with season context: the coach picker's quick numbers — average
  // coach points, the last 5 games' coach points (oldest first),
  // popularity (0-100), the change since the season's first price, the
  // price outlook and the last 10 prices (oldest first).
  avg_points?: number | null;
  form?: number[] | null;
  popularity?: number | null;
  gain?: number | null;
  price_outlook?: PriceOutlook | null;
  price_trend?: number[] | null;
};

// What a coach of this club stands to gain or lose this round: the venue,
// the opponent (and their power rank), and the multipliers applied to
// the coach's points for a win and a loss.
export type CoachOutlook = {
  // Which day of the round the game is on (missing from an older API).
  day?: number;
  is_home: boolean;
  opponent: {
    id: number;
    name: string | null;
    code: string | null;
    power_rank: number | null;
  };
  win_multiplier: number;
  loss_multiplier: number;
};

// GET /teams/{team}/coaches/{coach}/summary — the coach dialog.
export type CoachSummary = PriceStory & {
  credits: number | null;
  avg_points: number | null;
  // Share (0-100) of the season's teams with a coach that picked this one.
  popularity: number;
  // The round managers pick for now: the club's power rank going into
  // it and its game in it as a coach pick — null without a game.
  next_round:
    (CoachOutlook & { round_number: number; power_rank: number | null }) | null;
  next_games: UpcomingGame[];
  // Coach points of every game this season, oldest first.
  games: { round_number: number; points: number }[];
  // Across the season's teams: rounds this coach was fielded, how many
  // with Mastermind, and the extra points Mastermind added.
  mastermind: {
    fielded: number;
    activations: number;
    rate: number | null;
    extra_points: number;
    avg_extra: number | null;
  };
  // Each tactic on the club this season: its stat's average and what it
  // would have paid (on average, at best) over the club's games; how
  // often managers fielding the coach picked it; and the viewing team's
  // own use (null outside a team).
  tactic_record?: CoachTacticRecordEntry[];
};

export type CoachTacticRecordEntry = {
  tactic: CoachTactic;
  average: number | null;
  expected: number | null;
  best: number | null;
  pick_rate: number | null;
  mine: { times: number; points: number } | null;
};
