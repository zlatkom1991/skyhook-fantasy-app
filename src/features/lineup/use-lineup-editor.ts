import { useCallback, useMemo, useState } from 'react';

import {
  applyFormationChange,
  buildInitialDraft,
  canDropOn,
  currentZoneFor,
  lockedPlayerIds,
  moveOrSwapPlayer,
  rosterById,
  setCaptain,
  toSaveLineupPayload,
  type LineupDraft,
  type SlotTarget,
} from '@/shared/features/lineup/draft';
import type { Formation, Lineup } from '@/shared/features/lineup/types';
import type { RosterPlayer } from '@/shared/features/roster/types';

/**
 * The lineup being edited: tap a player to pick him up, then tap where he
 * goes (a swap with whoever is there). The rules are the site's own
 * (shared/features/lineup/draft.ts): positions, the bench, and who has
 * already played this round.
 */
export function useLineupEditor(lineup: Lineup, roster: RosterPlayer[]) {
  const initial = useMemo(() => buildInitialDraft(lineup, roster), [lineup, roster]);
  const [edited, setEdited] = useState<{ from: LineupDraft; draft: LineupDraft } | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [blocked, setBlocked] = useState(false);

  // A new lineup from the API (saved, refetched) starts the editor over.
  const draft = edited?.from === initial ? edited.draft : initial;
  const update = useCallback((next: LineupDraft) => setEdited({ from: initial, draft: next }), [initial]);

  const playersById = useMemo(() => rosterById(roster, lineup), [roster, lineup]);
  const locked = useMemo(() => lockedPlayerIds(roster), [roster]);

  const dirty = useMemo(
    () => JSON.stringify(toSaveLineupPayload(draft)) !== JSON.stringify(toSaveLineupPayload(initial)),
    [draft, initial],
  );

  const occupantOf = useCallback(
    (target: SlotTarget) =>
      draft.slots.find((slot) => {
        const zone = currentZoneFor(draft, slot.playerId);
        return zone !== null && sameZone(zone, target);
      }),
    [draft],
  );

  /** Whether the picked-up player may go to `target`. */
  const canGo = useCallback(
    (target: SlotTarget) => selected !== null && canDropOn(draft, selected, target, playersById, locked),
    [draft, selected, playersById, locked],
  );

  /** A tap on a spot: picks its player up, or puts the picked-up one there. */
  const tap = useCallback(
    (target: SlotTarget) => {
      setBlocked(false);
      const occupant = occupantOf(target);
      if (selected === null) {
        if (occupant) setSelected(occupant.playerId);
        return;
      }
      if (occupant?.playerId === selected) {
        setSelected(null);
        return;
      }
      if (canDropOn(draft, selected, target, playersById, locked)) {
        update(moveOrSwapPlayer(draft, selected, target, playersById, locked));
        setSelected(null);
        return;
      }
      // Not his spot: the tapped player is picked up instead.
      setSelected(occupant ? occupant.playerId : null);
    },
    [draft, selected, playersById, locked, occupantOf, update],
  );

  const changeFormation = useCallback(
    (formation: Formation) => {
      setSelected(null);
      const result = applyFormationChange(draft, formation, playersById, locked);
      if ('blocked' in result) {
        setBlocked(true);
        return;
      }
      setBlocked(false);
      update(result);
    },
    [draft, playersById, locked, update],
  );

  const makeCaptain = useCallback(
    (playerId: number) => {
      update(setCaptain(draft, playerId));
      setSelected(null);
    },
    [draft, update],
  );

  const discard = useCallback(() => {
    setEdited(null);
    setSelected(null);
    setBlocked(false);
  }, []);

  return {
    draft,
    dirty,
    selected,
    setSelected,
    blocked,
    playersById,
    locked,
    occupantOf,
    canGo,
    tap,
    changeFormation,
    makeCaptain,
    discard,
    payload: () => toSaveLineupPayload(draft),
  };
}

export function sameZone(a: SlotTarget, b: SlotTarget): boolean {
  if (a.type !== b.type) return false;
  if (a.type === 'sixth_man') return true;
  if (a.type === 'starter' && b.type === 'starter') return a.position === b.position && a.index === b.index;
  return 'index' in a && 'index' in b && a.index === b.index;
}
