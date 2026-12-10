// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import type { PlayerPosition } from '@/shared/features/players/types';

export type Formation = '1-2-2' | '1-3-1' | '2-1-2' | '2-2-1' | '3-1-1';

export type LineupSlotType =
  | 'starter_guard'
  | 'starter_forward'
  | 'starter_center'
  | 'bench'
  // Off the lineup in a roster with reserves (a Draft Classic league's
  // 13): scores nothing, holds no trait.
  | 'reserve';

export type TraitCard =
  | 'sharpshooter'
  | 'playmaker'
  | 'glass_cleaner'
  | 'pickpocket'
  | 'anchor'
  | 'bucket_getter';

// The coach's tactic for the round (one per lineup, see coach-tactics.ts).
export type CoachTactic =
  | 'defensive_clinic'
  | 'offensive_rhapsody'
  | 'run_and_gun'
  | 'extra_pass'
  | 'board_control'
  | 'full_court_press';

export type BoostCard =
  | '50'
  | '100'
  | 'bench_boost'
  | 'triple_captain'
  | 'extra_captain'
  | 'shield'
  | 'unlimited_transfers'
  | 'mastermind';

export type LineupSlot = {
  player_id: number;
  slot: LineupSlotType;
  // The spot within its group (left or right forward, a bench seat), as
  // it was saved — null from an older save.
  slot_index?: number | null;
  is_captain: boolean;
  // Extra Captain's second captain (missing from an older API).
  is_extra_captain?: boolean;
  is_sixth_man: boolean;
  // At most 2 traits total on one player — captain plus one card, or
  // any two different cards. See
  // LineupService::assertCaptainAndTraitCardAssignment.
  trait_cards: TraitCard[];
  player: {
    id: number;
    name: string;
    position: PlayerPosition | null;
    secondary_position?: PlayerPosition | null;
    // The number on his shirt ("0" and "00" differ); null until synced.
    jersey_number?: string | null;
    // A Draft Classic penalty player (0 CR, −10 FPT a round).
    is_penalty?: boolean;
    euroleague_team: {
      id: number;
      name: string;
    };
  };
};

// GET/PUT /teams/{team}/rounds/{round}/lineup — `persisted: false` means
// this is a suggested (unsaved) copy of the previous round, or an empty
// shell; it still has to be explicitly saved to take effect.
export type Lineup = {
  team_id: number;
  round_id: number;
  persisted: boolean;
  formation: Formation | null;
  boost_card_activated: BoostCard | null;
  coach_tactic?: CoachTactic | null;
  is_playoff_simplified: boolean;
  slots: LineupSlot[];
  used_boost_cards: BoostCard[];
  // Cards set in another round's lineup that isn't finalized yet — card
  // => that round's number. They can't be set here too.
  pending_boost_cards?: Partial<Record<BoostCard, number>>;
  // Whether there are saved changes since the current period's checkpoint
  // (round start, or the latest tip-off in it) that "Reset changes" can
  // roll back server-side — see TeamCheckpointService on the backend.
  can_reset: boolean;
  // The rules the team plays by (a Draft Classic league's own; a Classic
  // team's are the game's). Missing from an older API: the game's.
  rules?: LineupRules;
};

export type LineupRules = {
  has_coach: boolean;
  // The trait cards in play.
  traits: TraitCard[];
  // Each booster's copies still to play (besides this round's).
  boosters: Partial<Record<BoostCard, number>>;
  // How many players sit out as reserves.
  reserves: number;
};

// PUT /teams/{team}/rounds/{round}/lineup body. Every currently-active
// roster player must appear exactly once in `slots` — no more, no fewer.
export type SaveLineupSlot = {
  player_id: number;
  slot: LineupSlotType;
  slot_index?: number;
  is_captain?: boolean;
  is_extra_captain?: boolean;
  is_sixth_man?: boolean;
  trait_cards?: TraitCard[];
};

export type SaveLineupPayload = {
  formation: Formation;
  boost_card_activated: BoostCard | null;
  // Left out, the lineup keeps the tactic it has.
  coach_tactic?: CoachTactic | null;
  is_playoff_simplified?: boolean;
  slots: SaveLineupSlot[];
};
