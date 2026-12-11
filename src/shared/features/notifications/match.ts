// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import type { AppNotification } from './types';

// A match's result (mini league, Cup, duel), shown with the score up
// front and the rest under it.
export type MatchView = {
  result: 'win' | 'loss' | 'draw';
  score: number;
  opponentScore: number;
  opponent: string;
  // Where it was played ("Mini league · leg 2 of 6 · 1st in the table").
  context: string;
};

type Values = Record<string, string | number>;
export type Translate = {
  (key: string, values?: Values): string;
  has: (key: string) => boolean;
};

const str = (value: unknown) => (typeof value === 'string' ? value : '');
const num = (value: unknown) => (typeof value === 'number' ? value : 0);
const outcome = (value: unknown): MatchView['result'] =>
  value === 'win' || value === 'loss' ? value : 'draw';

/** A result notification's match (null: none, or a Cup won outright). */
export function matchOf(
  { type, data }: AppNotification,
  t: Translate,
): MatchView | null {
  const base = {
    score: num(data.score),
    opponentScore: num(data.opponent_score),
    opponent: str(data.opponent),
  };
  switch (type) {
    case 'mini_league_result':
      return {
        ...base,
        result: outcome(data.result),
        context: t('mini', { leg: num(data.leg), place: num(data.place) }),
      };
    case 'cup_result':
      // The title ("You won the Cup!") says more than the score.
      if (!data.opponent || data.champion) return null;
      return {
        ...base,
        result: data.through ? 'win' : 'loss',
        context:
          num(data.reward) > 0
            ? t('cupReward', {
                round: num(data.cup_round),
                reward: num(data.reward),
              })
            : t('cup', { round: num(data.cup_round) }),
      };
    case 'duel_result':
      return {
        ...base,
        result: outcome(data.result),
        context: t('duel', {
          round: num(data.round),
          points: `${num(data.points) > 0 ? '+' : ''}${num(data.points)}`,
        }),
      };
    default:
      return null;
  }
}
