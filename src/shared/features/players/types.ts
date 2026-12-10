// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

export type PlayerPosition = 'guard' | 'forward' | 'center';
export type PlayerStatus = 'active' | 'injured' | 'doubtful' | 'inactive';

// A player's current price and buy-eligibility for a specific season+round
// — present only when the search was given that context (season_id +
// round_id); null otherwise. See App\Services\Player\PlayerSearchService.
export type AvailablePlayer = {
  id: number;
  name: string;
  position: PlayerPosition | null;
  // A two-position player's other position (G/F, F/C) — see positions.ts.
  secondary_position?: PlayerPosition | null;
  // The number on his shirt ("0" and "00" differ); null until synced.
  jersey_number?: string | null;
  // A Draft Classic penalty player (0 CR, −10 FPT a round).
  is_penalty?: boolean;
  status: PlayerStatus;
  // On fire lately (PlayerFormService::isHot); null without form.
  is_hot?: boolean | null;
  // Superstar: his rounds left for the team buying (null otherwise).
  rounds_left?: number | null;
  euroleague_team: {
    id: number;
    name: string;
    code: string;
  };
  price: number | null;
  buy_locked: boolean | null;
  // With season + round context: the buy dialog's quick numbers —
  // average fantasy points, the last 5 games' fantasy points (oldest
  // first), popularity (0-100), the change since the season's first
  // price, the price outlook and the last 10 prices (oldest first).
  avg_fpt?: number | null;
  form?: number[] | null;
  popularity?: number | null;
  gain?: number | null;
  price_outlook?: PriceOutlook | null;
  price_trend?: number[] | null;
  // Also with season + round context: this round's game.
  round_game?: SearchRoundGame | null;
};

export type SearchRoundGame = {
  day: number;
  is_home: boolean;
  opponent: { id: number; code: string };
};

// The buy dialog's sort options (the API's sort_by).
export type PlayerSort =
  'price' | 'price_asc' | 'avg_fpt' | 'form' | 'popularity' | 'value';

// GET /teams/{team}/players/{player}/summary.
/** Where a price is heading after the latest round (see the API's PriceEngine). */
export type PriceOutlook =
  | 'rise_strong'
  | 'rise'
  | 'may_rise'
  | 'stable'
  | 'may_fall'
  | 'fall'
  | 'fall_strong';

export type PriceStory = {
  // Change since the season's first price.
  gain: number | null;
  // Null before the first price update.
  price_outlook: PriceOutlook | null;
  // The price every round up to the current one, oldest first.
  price_history: { round_number: number; price: number }[];
  // Every move: the new price holds from `round_number` on.
  price_changes: {
    round_number: number;
    from: number;
    to: number;
    reason: 'form' | 'demand' | 'absence';
  }[];
};

export type PlayerSummary = PriceStory & {
  // Price for the season's current round — null if none is set.
  credits: number | null;
  // Average fantasy points per game this season — null before any game.
  avg_fpt: number | null;
  games_played: number;
  // Share (0-100) of the season's teams that currently own the player.
  popularity: number;
  // On fire lately, and injured or not (missing from an older API).
  is_hot?: boolean;
  status?: PlayerStatus;
  // Superstar: his rounds left for the team (null otherwise).
  rounds_left?: number | null;
  // The club's next (up to) 5 games that haven't tipped off, soonest first.
  next_games: UpcomingGame[];
  // Every game played this season, oldest first.
  games: PlayerGame[];
  current_round?: CurrentRoundGame | null;
  // Captain, then the 6 trait cards.
  trait_record: TraitRecordEntry[];
};

export type UpcomingGame = {
  round_number: number;
  tip_off_at: string;
  is_home: boolean;
  postponed: boolean;
  opponent: { id: number; name: string; code: string };
};

export type GameFpt = {
  round_number: number;
  fpt: number;
};

export type PlayerGame = GameFpt & {
  is_home: boolean;
  opponent: { id: number; name: string; code: string };
  // The player's price that round, and the change from the previous
  // priced round — null when unknown.
  credits: number | null;
  price_change: number | null;
  minutes: number;
  // Null only from an API that hasn't run the migration adding it.
  seconds: number | null;
  // Null for games synced before starters were recorded.
  started: boolean | null;
  points: number;
  rebounds: number;
  assists: number;
  steals: number;
  blocks: number;
  turnovers: number;
  three_pm: number;
  fg_pct: number;
  pir: number;
  // The rest of the box score, and how the game stands (live or final).
  two_pm?: number | null;
  two_pa?: number | null;
  three_pa?: number | null;
  ftm?: number | null;
  fta?: number | null;
  offensive_rebounds?: number | null;
  defensive_rebounds?: number | null;
  fouls?: number | null;
  fouls_drawn?: number | null;
  blocks_against?: number | null;
  plus_minus?: number | null;
  game_status?: 'scheduled' | 'in_progress' | 'finished' | 'postponed';
  team_score?: number | null;
  opponent_score?: number | null;
};

// The season's current round and the player's club's game in it.
export type CurrentRoundGame = {
  round_number: number;
  game: {
    is_home: boolean;
    opponent: { id: number; name: string; code: string };
    tip_off_at: string;
    status: 'scheduled' | 'in_progress' | 'finished' | 'postponed';
  } | null;
};

export type TraitRecordEntry = {
  // 'captain' or a trait card.
  trait: string;
  // Rounds this player held the trait on the viewing team.
  mine: {
    times: number;
    // Rounds the card paid out — null for the captain.
    hits: number | null;
    points: number;
  };
  // This season, across every team.
  global: {
    // Rounds he led the league in the card's category — null for captain.
    led_league: number | null;
    // Share (0-100) of his lineup appearances in scored rounds where the
    // manager gave him the trait — null before he's been in any lineup.
    pick_rate: number | null;
    // Per-game average of the category (fantasy points for the captain).
    category_avg: number | null;
  };
};
