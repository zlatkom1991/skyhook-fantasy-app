// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import type { CoachTactic } from './types';

export type { CoachTactic } from './types';

// Where a tactic stands in the coach's game: its stat so far (null before
// tip-off), whether the game is over, and its points — 0 until it is.
export type CoachTacticStanding = {
  value: number | null;
  final: boolean;
  points: number;
};

// Ahead of the game: the stat's season average for this matchup, and
// what the tactic earned on average over those games.
export type CoachTacticForecast = {
  average: number;
  expected: number;
};

// The same order as the API's CoachTactic enum. The rules (rate and
// threshold) live in the translations' `rules`, worded per tactic.
export const COACH_TACTICS: CoachTactic[] = [
  'defensive_clinic',
  'offensive_rhapsody',
  'run_and_gun',
  'extra_pass',
  'board_control',
  'full_court_press',
];

// The artwork for each tactic (public/traits/*.svg) — a whole square,
// like a trait card's image, wherever a tactic shows up.
export const COACH_TACTIC_IMAGES: Record<CoachTactic, string> = {
  defensive_clinic: '/traits/defensive-clinic.svg',
  offensive_rhapsody: '/traits/offensive-rhapsody.svg',
  run_and_gun: '/traits/run-and-gun.svg',
  extra_pass: '/traits/extra-pass.svg',
  board_control: '/traits/board-control.svg',
  full_court_press: '/traits/full-court-press.svg',
};
