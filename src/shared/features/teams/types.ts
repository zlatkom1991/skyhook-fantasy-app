// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import type { BoostCard } from '@/shared/features/lineup/types';
// A team's game mode family (App\Enums\TeamFormat on the backend). Season
// and Head-to-Head share one team format, "points" — the specific league
// format is chosen per league, not per team (see LeagueFormatValue).
// "superstar" is Classic with no budget and no transfer limit, each player
// and coach good for a few rounds a season (features/lineup/superstar).
export type TeamFormatValue =
  'points' | 'superstar' | 'draft' | 'auction_draft';

// A league's exact scoring format (App\Enums\LeagueFormat on the backend).
export type LeagueFormatValue =
  'season' | 'h2h' | 'superstar' | 'draft' | 'auction_draft';

export type RoundStatus = 'upcoming' | 'locked' | 'finalized';

// A team's cosmetic jersey (App\Enums\JerseyPattern on the backend) — see
// features/teams/jersey-palette.ts for the curated color list and
// components/team/jersey-badge.tsx for how it's drawn. secondary_color is
// null only for 'solid' (the one pattern that doesn't need it).
export type JerseyPattern =
  'solid' | 'stripes' | 'halves' | 'hoops' | 'sleeve_contrast';

// App\\Enums\\TraitSkin on the backend: a set's folder in public/skins.
export type TraitSkin =
  | 'rome'
  | 'egypt'
  | 'vikings'
  | 'samurai'
  | 'modern-army'
  | 'knights'
  | 'sparta'
  | 'pirates'
  | 'mongols'
  | 'space'
  | 'mafia'
  | 'kitchen'
  | 'rock-band'
  | 'wild-west'
  | 'heroes'
  | 'olympus'
  | 'serbia'
  | 'greece'
  | 'turkey'
  | 'lithuania';

// App\\Enums\\IconPack on the backend: trait and booster icons bought on
// their own (public/icon-packs/<value>), drawn over a set's.
export type IconPack =
  'neon' | 'pixel-8bit' | 'gold-luxe' | 'sticker' | 'holo-glass' | 'chalkboard';

export type Jersey = {
  pattern: JerseyPattern;
  primary_color: string;
  secondary_color: string | null;
  // Null lets JerseyBadge's renderer auto-pick a legible color instead.
  text_color: string | null;
  // A trait skin set worn on the pitch instead of the jersey (see
  // features/teams/skins.ts); null or absent = the jersey.
  skin?: TraitSkin | null;
  // With a skin on: the players in its figures (else the jersey), the
  // coach in its coach figure (else the suit), and roles worn from other
  // owned sets. Absent = true / true / none.
  skin_players?: boolean;
  skin_coach?: boolean;
  skin_roles?: Partial<Record<SkinLookKey, TraitSkin>> | null;
  // The set whose trait, tactic and booster icons the team shows.
  icons?: TraitSkin | null;
  // An icon pack drawn over those (traits and boosters).
  icon_pack?: IconPack | null;
};

// A figure of a set (features/teams/skins.ts SkinLook).
export type SkinLookKey =
  | 'basic'
  | 'captain'
  | 'sniper'
  | 'maestro'
  | 'rebounder'
  | 'pickpocket'
  | 'blocker'
  | 'finisher'
  | 'coach';

// A team's chosen pitch background (App\Enums\Court on the backend) — see
// features/lineup/court-catalog.ts for the matching artwork/labels.
export type CourtTheme =
  | 'classic_maple'
  | 'classic_green'
  | 'classic_red'
  | 'natural_oak'
  | 'scandi_light'
  | 'outdoor_concrete'
  | 'arena_light'
  | 'black_white'
  | 'city_map'
  | 'hardwood_elite'
  | 'parquet_legacy'
  | 'mountain_sunset'
  | 'royal_gold'
  | 'neon_night'
  | 'inferno'
  | 'glacier'
  | 'galaxy'
  | 'street_legend'
  | 'carbon_strike'
  | 'shatter_blue_orange'
  | 'shatter_toxic'
  | 'bauhaus_sunset'
  | 'bauhaus_ocean'
  | 'set_rome'
  | 'set_egypt'
  | 'set_vikings'
  | 'set_samurai'
  | 'set_modern_army'
  | 'set_knights'
  | 'set_sparta'
  | 'set_pirates'
  | 'set_mongols'
  | 'set_space'
  | 'set_mafia'
  | 'set_kitchen'
  | 'set_rock_band'
  | 'set_wild_west'
  | 'set_heroes'
  | 'set_olympus'
  | 'set_serbia'
  | 'set_greece'
  | 'set_turkey'
  | 'set_lithuania';

export type CurrentRound = {
  id: number;
  round_number: number;
  locks_at: string;
  status: RoundStatus;
  // A game of the round is being played: every lineup holds until it's
  // over (between game days they open again).
  live?: boolean;
};

// Season/H2H mode only (see RosterService::attachTransferStatus() on the
// backend) — null for draft/auction teams, where the whole concept
// doesn't apply. `limit` null means this round has no transfer cap (every
// 10th round, the round before the playoffs start, or Unlimited
// Transfers is active) — see docs/PLAN.md > "Transferi i waiver sistem".
export type TeamTransfers = {
  used: number;
  limit: number | null;
};

// The head coach's suit (see CoachJacket). Each null color follows the
// jersey: suit = primary, tie = secondary, pocket square = text color.
export type CoachSuit = {
  suit_color: string | null;
  tie_color: string | null;
  pocket_color: string | null;
};

export type FantasyTeam = {
  id: number;
  name: string;
  format: TeamFormatValue;
  budget_remaining: number | null;
  jersey: Jersey;
  // Always sent by the API; optional only so older fixtures still type.
  coach_suit?: CoachSuit;
  court: CourtTheme;
  transfers: TeamTransfers | null;
  // Set by FantasyTeamService::attachLeagueStandings() — null if that
  // wasn't called for this response (e.g. the create-team endpoint).
  season_points: number | null;
  // Null when the season has no current round yet; otherwise reflects
  // the round's live, in-progress score, not just finalized rounds.
  current_round_points: number | null;
  // The latest round that has started (the one before the current round
  // while that's still upcoming) and the team's points in it — null
  // before any round has started.
  last_round_number?: number | null;
  last_round_points?: number | null;
  // The booster played in the current round, if any.
  active_boost_card?: BoostCard | null;
  season: {
    id: number;
    euroleague_season: string;
    status: string;
    current_round_id: number | null;
    current_round: CurrentRound | null;
  };
};

export type TeamLeague = {
  id: number;
  name: string;
  format: LeagueFormatValue;
  visibility: 'public' | 'private';
  is_global: boolean;
  // The VIP league (every VIP manager's teams).
  is_vip?: boolean;
  // A country's league (joined automatically, a main league like the
  // global one); null for every other league.
  country?: { iso_code: string; name: string } | null;
  // Only present for the team's own private leagues.
  invite_code: string | null;
  // This team's 1-based rank among the league's member teams, by season
  // points. teams_count is the league's current member count. Both come
  // from the shared season leaderboard, not a per-league scoring pass —
  // see FantasyTeamService::attachLeagueStandings() on the backend.
  teams_count: number | null;
  rank: number | null;
  // Its place before the season's last finished round (how it moved);
  // null before one.
  previous_rank?: number | null;
};

// Returned by the team list and the single-team endpoints, both of which
// eager-load leagues; the create endpoint doesn't, so it stays on the plain
// FantasyTeam type above.
// A team as the Game Center's mode cards show it (GET /teams?view=slots):
// no points, ranks or transfers — and a draft team's one league.
export type TeamSlot = Pick<
  FantasyTeam,
  'id' | 'name' | 'format' | 'jersey'
> & {
  season: { status: string };
  leagues: { id: number; name: string }[];
  // What the season's round still open misses: nothing to play (no
  // lineup saved, none to carry over) or no captain; null when all set
  // or once it has locked.
  lineup_issue?: 'no_lineup' | 'no_captain' | null;
};

// GET /teams?view=leagues — a team (in a season still on) with just its
// leagues and its place in each.
export type TeamLeagues = {
  id: number;
  name: string;
  format: TeamFormatValue | null;
  leagues: (Pick<
    TeamLeague,
    'id' | 'name' | 'format' | 'is_global' | 'is_vip' | 'country' | 'rank'
  > & { teams_count: number })[];
};

export type FantasyTeamWithLeagues = FantasyTeam & {
  leagues: TeamLeague[];
};

// A team's whole look as the look editor saves it (PUT /teams/{id}/look).
export type TeamLook = {
  skin: TraitSkin | null;
  skin_players: boolean;
  skin_coach: boolean;
  skin_roles: Partial<Record<SkinLookKey, TraitSkin>> | null;
  icons: TraitSkin | null;
  icon_pack: IconPack | null;
  court: CourtTheme;
  jersey: {
    pattern: JerseyPattern;
    primary_color: string;
    secondary_color: string | null;
    text_color: string | null;
  };
  coach_suit: CoachSuit;
};
