// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import { playerPositions } from './positions';
import type { AvailablePlayer, PlayerPosition } from './types';

// Why a player can't be bought now (null: he can).
export type BuyBlock = 'locked' | 'owned' | 'positionFull' | 'overBudget';

/**
 * Whether the market's player can be bought right now, and if not why —
 * his game has started (locked), he's already in the lineup (owned), his
 * positions have no room left, or he costs more than the budget left.
 * No price yet (none for the round) blocks him too, without a reason.
 */
export function playerBuyState(
  player: AvailablePlayer,
  {
    takenPlayerIds,
    canRoster,
    budgetRemaining,
  }: {
    takenPlayerIds: Set<number>;
    canRoster: (positions: PlayerPosition[]) => boolean;
    budgetRemaining: number;
  },
): { disabled: boolean; overBudget: boolean; block: BuyBlock | null } {
  const taken = takenPlayerIds.has(player.id);
  const positions = playerPositions(player);
  const full = positions.length > 0 && !canRoster(positions);
  const overBudget =
    !taken && player.price !== null && player.price > budgetRemaining;
  const block: BuyBlock | null = player.buy_locked
    ? 'locked'
    : taken
      ? 'owned'
      : full
        ? 'positionFull'
        : overBudget
          ? 'overBudget'
          : null;

  return {
    disabled: block !== null || player.price === null,
    overBudget,
    block,
  };
}
