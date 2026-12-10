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
 * The lineup being edited: drag a player onto another spot (a swap with
 * whoever is there), tap one for his actions (captain). The rules are the
 * site's own
 * (shared/features/lineup/draft.ts): positions, the bench, and who has
 * already played this round.
 */
export function useLineupEditor(lineup: Lineup, roster: RosterPlayer[]) {
  const initial = useMemo(() => buildInitialDraft(lineup, roster), [lineup, roster]);
  const [edited, setEdited] = useState<{ from: LineupDraft; draft: LineupDraft } | null>(null);
  // The player being dragged, and the one whose actions are open.
  const [dragging, setDragging] = useState<number | null>(null);
  const [focused, setFocused] = useState<number | null>(null);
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

  /** Whether the dragged player may go to `target`. */
  const canGo = useCallback(
    (target: SlotTarget) => dragging !== null && canDropOn(draft, dragging, target, playersById, locked),
    [draft, dragging, playersById, locked],
  );

  const startDrag = useCallback((playerId: number) => {
    setBlocked(false);
    setFocused(null);
    setDragging(playerId);
  }, []);

  /** The dragged player let go over `target`: moved there if he may go. */
  const drop = useCallback(
    (target: SlotTarget | null) => {
      if (dragging !== null && target && canDropOn(draft, dragging, target, playersById, locked)) {
        update(moveOrSwapPlayer(draft, dragging, target, playersById, locked));
      }
      setDragging(null);
    },
    [draft, dragging, playersById, locked, update],
  );

  const cancelDrag = useCallback(() => setDragging(null), []);

  const changeFormation = useCallback(
    (formation: Formation) => {
      setFocused(null);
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
      setFocused(null);
    },
    [draft, update],
  );

  const discard = useCallback(() => {
    setEdited(null);
    setFocused(null);
    setDragging(null);
    setBlocked(false);
  }, []);

  return {
    draft,
    dirty,
    dragging,
    focused,
    setFocused,
    blocked,
    playersById,
    locked,
    occupantOf,
    canGo,
    startDrag,
    drop,
    cancelDrag,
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
