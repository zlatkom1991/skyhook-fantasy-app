// Copied from skyhook-fantasy-web by scripts/sync-shared.mjs. Do not edit
// here: change the site, then run npm run shared.

import type { LineupDraft } from './draft';
import { pitchTraitsFor, type PitchTraitEntry } from './pitch-trait-catalog';
import type { Lineup, LineupRules } from './types';

/**
 * What the editor plays by: the team's rules (a Draft Classic league's
 * own; an older API's lineup has none — the game's), whether it has a
 * coach, and this round's trait picks — Extra Captain's included when
 * active — only the cards in play.
 */
export function editorRules(
  lineup: Lineup,
  draft: LineupDraft,
  // A Classic team (it buys): the game's coach when the API says nothing.
  canBuy: boolean,
): {
  rules: LineupRules | undefined;
  hasCoach: boolean;
  traits: PitchTraitEntry[];
} {
  const rules = lineup.rules;

  return {
    rules,
    hasCoach: rules?.has_coach ?? canBuy,
    traits: pitchTraitsFor(draft.boostCardActivated).filter(
      (entry) =>
        !rules ||
        entry.key === 'captain' ||
        entry.key === 'extra_captain' ||
        rules.traits.includes(entry.key),
    ),
  };
}
