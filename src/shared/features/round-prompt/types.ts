// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

// GET /me/round-prompt — what to show a manager before a round locks.
export type RoundPrompt = {
  // The round's popup, the next day's strip, or nothing.
  show: 'modal' | 'strip' | null;
  // Their first round with it: the popup says more.
  intro: boolean;
  round: { id: number; number: number; locks_at: string };
  duels: {
    used: number;
    limit: number;
    // Still worth a reminder: none yet, reminders on, not put off.
    remind: boolean;
  };
};
