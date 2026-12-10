// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import type { LineupDraft } from './draft';
import { roundCredits } from '@/shared/features/players/credits';
import type { RosterPlayer } from '@/shared/features/roster/types';

/**
 * The team's budget as if the current draft were saved right now — refunds
 * persisted players no longer in the draft (at their sell value: half of a
 * price rise, the whole of a drop), charges staged (not-yet-
 * persisted) players still in it. `stagedPrices` holds prices only for
 * players picked this session, keyed by player id.
 */
export function effectiveBudget(
  persistedRoster: RosterPlayer[],
  draft: LineupDraft,
  stagedPrices: Map<number, number>,
  budgetRemaining: number,
): number {
  const keptIds = new Set(draft.slots.map((slot) => slot.playerId));
  const refund = persistedRoster
    .filter((rosterPlayer) => !keptIds.has(rosterPlayer.player.id))
    .reduce(
      (sum, rosterPlayer) =>
        sum + (rosterPlayer.sell_price ?? rosterPlayer.purchase_price ?? 0),
      0,
    );
  const newCost = draft.slots.reduce(
    (sum, slot) => sum + (stagedPrices.get(slot.playerId) ?? 0),
    0,
  );

  return roundCredits(budgetRemaining + refund - newCost);
}

/**
 * The editor's live budget: effectiveBudget, plus a coach swap — the
 * saved coach back at his sell value, the new one charged.
 */
export function editorBudget({
  roster,
  draft,
  stagedPrices,
  budgetRemaining,
  savedCoach,
  newCoachPrice,
}: {
  roster: RosterPlayer[];
  draft: LineupDraft;
  stagedPrices: Map<number, number>;
  budgetRemaining: number;
  // Only when the coach changed: the one being replaced.
  savedCoach: {
    sell_price?: number | null;
    purchase_price: number | null;
  } | null;
  newCoachPrice: number;
}): number {
  const coachRefund = savedCoach
    ? (savedCoach.sell_price ?? savedCoach.purchase_price ?? 0)
    : 0;

  return roundCredits(
    effectiveBudget(roster, draft, stagedPrices, budgetRemaining) +
      coachRefund -
      newCoachPrice,
  );
}
