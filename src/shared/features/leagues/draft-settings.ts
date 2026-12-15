// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import type { BoostCard, TraitCard } from '@/shared/features/lineup/types';

// A Draft Classic league's rules, as the API keeps them
// (App\Services\League\DraftLeagueSettings): chosen by its admin.
export type DraftSettings = {
  scoring: 'total' | 'h2h';
  max_teams: number;
  budget: number;
  coach: boolean;
  roster_size: 10 | 13;
  traits: TraitCard[];
  boosters: Record<BoostCard, number>;
  transfers_per_round: number;
  no_transfer_rounds: number[];
  unlimited_transfer_rounds: number[];
  processing_hours: number;
  trades: boolean;
  trade_deadline_round: number | null;
  pick_hours: number;
  night_pause: boolean;
  playoff_teams: number;
};

export const DRAFT_MIN_TEAMS = 4;
export const DRAFT_MAX_TEAMS = 20;
export const DRAFT_BUDGET_MIN = 50;
export const DRAFT_BUDGET_MAX = 200;
export const DRAFT_ROSTER_SIZES = [10, 13] as const;
export const DRAFT_PICK_HOURS = [1, 4, 8, 12, 24] as const;
export const DRAFT_PROCESSING_HOURS = [2, 3, 4, 6, 8, 12, 24, 48] as const;
export const DRAFT_PLAYOFF_TEAMS = [0, 2, 4, 8] as const;
export const DRAFT_MAX_BOOSTER_COPIES = 5;
export const DRAFT_MAX_TRANSFERS = 10;
export const REGULAR_SEASON_ROUNDS = 38;

export const ALL_TRAITS: TraitCard[] = [
  'sharpshooter',
  'playmaker',
  'glass_cleaner',
  'pickpocket',
  'anchor',
  'bucket_getter',
];

// The same defaults the API fills in.
export const DEFAULT_DRAFT_SETTINGS: DraftSettings = {
  scoring: 'total',
  max_teams: 10,
  budget: 100,
  coach: true,
  roster_size: 10,
  traits: ALL_TRAITS,
  boosters: {
    '50': 1,
    '100': 1,
    bench_boost: 1,
    triple_captain: 1,
    extra_captain: 1,
    shield: 1,
    unlimited_transfers: 1,
    mastermind: 1,
  },
  transfers_per_round: 2,
  no_transfer_rounds: [],
  unlimited_transfer_rounds: [10, 20, 30, REGULAR_SEASON_ROUNDS],
  processing_hours: 24,
  trades: true,
  trade_deadline_round: 30,
  pick_hours: 8,
  night_pause: true,
  playoff_teams: 0,
};

// The roster each size makes up: 10 is 2C/4F/4G, 13 adds a reserve per
// position.
export const ROSTER_COMPOSITION: Record<
  DraftSettings['roster_size'],
  { C: number; F: number; G: number }
> = {
  10: { C: 2, F: 4, G: 4 },
  13: { C: 3, F: 5, G: 5 },
};

/**
 * What's at odds in the rules as a whole (each field alone is already
 * kept in range by its control): the message keys under
 * League.draftSettings.errors, by field.
 */
export function draftSettingsErrors(
  settings: DraftSettings,
): Partial<Record<keyof DraftSettings, string>> {
  const errors: Partial<Record<keyof DraftSettings, string>> = {};

  if (
    settings.no_transfer_rounds.some((round) =>
      settings.unlimited_transfer_rounds.includes(round),
    )
  ) {
    errors.unlimited_transfer_rounds = 'roundsOverlap';
  }

  if (settings.playoff_teams >= settings.max_teams) {
    errors.playoff_teams = 'playoffsTooMany';
  }

  return errors;
}
