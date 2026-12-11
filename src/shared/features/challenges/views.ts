// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import type { CurrentChallenge, RoundChallenges } from './types';

/** Each of the round's challenges with the viewer's part in it (easy, medium, hard). */
export function challengeViews(round: RoundChallenges): CurrentChallenge[] {
  const { challenges, me, ...shared } = round;
  return challenges.map((challenge) => {
    const mine = me?.challenges.find((row) => row.id === challenge.id);
    return {
      ...shared,
      ...challenge,
      me: me
        ? {
            has_team: me.has_team,
            team_id: me.team_id,
            progress: mine?.progress ?? null,
            completed: mine?.completed ?? null,
            earned: mine?.earned ?? null,
            streak: me.streak,
            recent: me.recent,
          }
        : null,
    };
  });
}

/** The one to show first: the first not done yet (else the first). */
export function focusIndex(views: CurrentChallenge[]): number {
  const open = views.findIndex((view) => view.me?.completed !== true);
  return open === -1 ? 0 : open;
}

/** How many are done, and the Swish still to be had. */
export function challengeTally(views: CurrentChallenge[]) {
  return {
    done: views.filter((view) => view.me?.completed === true).length,
    total: views.length,
    reward: views.reduce((sum, view) => sum + view.reward, 0),
    open: views
      .filter((view) => view.me?.completed !== true)
      .reduce((sum, view) => sum + view.reward, 0),
  };
}

/** A round counts toward the streak with at least one done. */
export const roundDone = (row: { completed: number }) => row.completed > 0;
