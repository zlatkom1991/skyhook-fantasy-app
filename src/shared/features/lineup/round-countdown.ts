// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

/**
 * A rough "time left until locks_at" label (e.g. "08:59:58", or "2d
 * 05:12:40" when more than a day out) — a one-shot read of `Date.now()`
 * at render time, not a live-ticking clock. Clamped to "00:00:00" once
 * the deadline has passed (the caller decides whether to still show it
 * — this never returns a negative duration).
 */
export function formatLockCountdown(locksAt: string): string {
  const diffMs = new Date(locksAt).getTime() - Date.now();

  if (diffMs <= 0) {
    return '00:00:00';
  }

  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  const clock = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;

  return days > 0 ? `${days}d ${clock}` : clock;
}

/**
 * The soonest of these games still to tip off — once the round is under
 * way, the next moment a lineup player locks. Undefined when none is
 * left (or none says when).
 */
export function nextTipOff(
  games: ReadonlyArray<{ tip_off_at?: string } | null | undefined>,
  now: number = Date.now(),
): string | undefined {
  return games
    .map((game) => game?.tip_off_at)
    .filter(
      (at): at is string => at !== undefined && new Date(at).getTime() > now,
    )
    .sort((a, b) => new Date(a).getTime() - new Date(b).getTime())[0];
}

/**
 * What a lineup's clock counts down to: the round's lock while it's
 * ahead, else (the round under way) the next of `games` to tip off.
 * Undefined: nothing left to count to.
 */
export function lineupClock(
  locksAt: string | undefined,
  games: ReadonlyArray<{ tip_off_at?: string } | null | undefined> = [],
): string | undefined {
  const now = Date.now();
  if (locksAt && new Date(locksAt).getTime() > now) return locksAt;
  return nextTipOff(games, now);
}
