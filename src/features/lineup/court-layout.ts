import type { Formation } from '@/shared/features/lineup/types';
import type { PlayerPosition } from '@/shared/features/players/types';

// The phone's court, as on the site's phones (skyhook-fantasy-web
// features/lineup/pitch-layout.ts, the "sm" scale): a 9:8 half court,
// centers by the basket at the top, guards at the bottom, forwards halfway.

export const COURT_RATIO = 9 / 8;

export const CARD = { width: 104, jersey: 52, nameRow: 20, strip: 30 } as const;

// How far a jersey tucks under the name box.
const TUCK = 0.25;

export function cardHeight(jersey: number, nameRow: number, strip: number): number {
  return Math.round((jersey * 232) / 200) - Math.round(jersey * TUCK) + nameRow + strip + 2;
}

export const jerseyTuck = (jersey: number) => Math.round(jersey * TUCK);

// Each card's middle, off the court's middle, in % of its width.
const ROW_SPREAD: Record<Formation, Record<PlayerPosition, number[]>> = {
  '1-2-2': { center: [-16, 16], forward: [-31, 31], guard: [0] },
  '1-3-1': { center: [0], forward: [-31, 0, 31], guard: [0] },
  '2-1-2': { center: [-16, 16], forward: [0], guard: [-31, 31] },
  '2-2-1': { center: [0], forward: [-31, 31], guard: [-16, 16] },
  '3-1-1': { center: [0], forward: [0], guard: [-30, 0, 30] },
};

const MARGIN = { top: 2, bottom: 3 };

export type CourtSpot = { position: PlayerPosition; index: number; left: number; top: number };

/** Where each starter's card stands on a court `width` wide, in px. */
export function courtSpots(formation: Formation, width: number): CourtSpot[] {
  const height = width / COURT_RATIO;
  const card = cardHeight(CARD.jersey, CARD.nameRow, CARD.strip);
  const tops: Record<PlayerPosition, number> = {
    center: (height * MARGIN.top) / 100,
    guard: height - (height * MARGIN.bottom) / 100 - card,
    forward: 0,
  };
  tops.forward = (tops.center + tops.guard) / 2;

  return (['center', 'forward', 'guard'] as const).flatMap((position) =>
    ROW_SPREAD[formation][position].map((offset, index) => ({
      position,
      index,
      top: tops[position],
      left: (width * (50 + offset)) / 100 - CARD.width / 2,
    })),
  );
}
