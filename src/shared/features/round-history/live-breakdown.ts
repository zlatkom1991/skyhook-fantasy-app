// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import { slotPointsSplit } from './points-split';
import type { RoundHistory } from './types';

export type LiveBreakdown = {
  // The team's round total as scored (the round's booster included).
  total: number;
  // PIR as it counts: the starters and the 6th man, then the plain bench.
  starters: number;
  bench: number;
  // What the captaincy and the trait cards added.
  traits: number;
  coach: number;
  // The coach's tactic, null without one.
  tactic: number | null;
  // Lineup players who have played so far, of all who can.
  played: number;
  players: number;
};

const oneDecimal = (value: number) => Math.round(value * 10) / 10;

/**
 * A round's points as they stand, in the parts the live bar shows: each
 * slot split as its card splits it (slotPointsSplit), summed by where he
 * sits, with the coach's and his tactic's. Reserves score nothing.
 */
export function liveBreakdown(history: RoundHistory): LiveBreakdown {
  let starters = 0;
  let bench = 0;
  let traits = 0;
  let played = 0;
  const lineup = history.slots.filter((slot) => slot.slot !== 'reserve');

  for (const slot of lineup) {
    const split = slotPointsSplit(
      slot,
      history.trait_outcomes,
      history.boost_card_activated,
    );
    if (!split) continue;
    played += 1;
    if (slot.slot === 'bench' && !slot.is_sixth_man) bench += split.pir;
    else starters += split.pir;
    traits += split.pick ?? 0;
  }

  const coach = history.breakdown?.coach_points ?? 0;
  const tactic = history.coach_tactic?.points ?? null;

  return {
    total: oneDecimal(
      history.points ?? starters + bench + traits + coach + (tactic ?? 0),
    ),
    starters: oneDecimal(starters),
    bench: oneDecimal(bench),
    traits: oneDecimal(traits),
    coach: oneDecimal(coach),
    tactic: tactic === null ? null : oneDecimal(tactic),
    played,
    players: lineup.length,
  };
}
