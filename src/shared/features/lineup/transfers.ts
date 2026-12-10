// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import { rosterPlayerIds, type LineupDraft } from './draft';

/**
 * Adds how many transfers the CURRENT (unsaved) draft represents on top
 * of `transfers.used` — mirrors RosterService::saveRoster()'s own
 * counting on the backend exactly, so the status bar can show this live,
 * as soon as something changes, instead of only after Save. Only a
 * player actually being released counts — same reasoning as the backend:
 * building an empty roster for the first time, or picking a coach for
 * the first time, is never a transfer. `transfers: null` (draft/auction
 * teams, where the whole concept doesn't apply) passes straight through.
 * Unlimited Transfers in the draft lifts the limit at once (`null`, "∞"),
 * before Save — the roster save activates it on the API too.
 */
export function liveTransfers(
  transfers: { used: number; limit: number | null } | null,
  persistedPlayerIds: number[],
  draft: LineupDraft,
  persistedCoachId: number | null,
  currentCoachId: number | null,
): { used: number; limit: number | null } | null {
  if (!transfers) return null;

  const targetIds = new Set(rosterPlayerIds(draft));
  const released = persistedPlayerIds.filter((id) => !targetIds.has(id));
  const coachChanged =
    persistedCoachId !== null && persistedCoachId !== currentCoachId;

  return {
    used: transfers.used + released.length + (coachChanged ? 1 : 0),
    limit:
      draft.boostCardActivated === 'unlimited_transfers'
        ? null
        : transfers.limit,
  };
}
