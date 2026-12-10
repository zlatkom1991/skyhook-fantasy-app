// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

/** The range every player and coach price lives in (credits). */
export const MIN_PRICE = 4;
export const MAX_PRICE = 20;

/** Rounds credit arithmetic (budget sums) to the one decimal prices use. */
export function roundCredits(value: number): number {
  return Math.round(value * 10) / 10;
}

/** A price or budget as shown: always one decimal ("12.0", "8.4"). */
export function formatCredits(value: number | null | undefined): string {
  return value == null ? '—' : roundCredits(value).toFixed(1);
}

/** A price change with its sign ("+0.6", "-1.2"); a dash for none. */
export function formatCreditChange(value: number | null | undefined): string {
  if (value == null) return '—';
  const rounded = roundCredits(value);
  return rounded > 0 ? `+${rounded.toFixed(1)}` : rounded.toFixed(1);
}
