// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import type { PlayerPosition } from './types';

type HasPositions = {
  position: PlayerPosition | null;
  secondary_position?: PlayerPosition | null;
};

/**
 * Every position a player can play — the main one, plus the secondary
 * one for a two-position player (G/F, F/C).
 */
export function playerPositions(player: HasPositions): PlayerPosition[] {
  const positions = [player.position, player.secondary_position].filter(
    (value): value is PlayerPosition => value != null,
  );
  return [...new Set(positions)];
}

export function playsPosition(
  player: HasPositions,
  position: PlayerPosition,
): boolean {
  return playerPositions(player).includes(position);
}
