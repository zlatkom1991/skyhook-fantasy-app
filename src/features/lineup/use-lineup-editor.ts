import { useCallback, useMemo, useState } from 'react';

import {
  applyFormationChange,
  buildInitialDraft,
  canDropOn,
  currentZoneFor,
  lockedPlayerIds,
  moveOrSwapPlayer,
  placePlayerInSlot,
  removePlayerFromDraft,
  rosterById,
  rosterPlayerIds,
  setBoostCard,
  setCaptain,
  setCoachTactic,
  setExtraCaptain,
  toSaveLineupPayload,
  type LineupDraft,
  type SlotTarget,
} from '@/shared/features/lineup/draft';
import { editorBudget } from '@/shared/features/lineup/budget';
import { editorRules } from '@/shared/features/lineup/editor-rules';
import { canRosterPositions, isRosterComplete } from '@/shared/features/lineup/roster-composition';
import { liveTransfers } from '@/shared/features/lineup/transfers';
import type { AvailablePlayer, PlayerPosition } from '@/shared/features/players/types';
import type { PitchTraitKey } from '@/shared/features/lineup/pitch-trait-catalog';
import {
  allTraitsAssigned,
  assignTraitCard,
  canAssignTrait,
  overloadedPlayerNames,
  removeTraitCard,
  traitHolderSlot,
  unplacedTraits,
} from '@/shared/features/lineup/trait-assignment';
import { canRemoveTrait, canSwapTrait, swapTrait } from '@/shared/features/lineup/trait-swap';
import type { BoostCard, CoachTactic, Formation, Lineup } from '@/shared/features/lineup/types';
import type { Coach, RosterPlayer } from '@/shared/features/roster/types';

/** Why a pick couldn't go to a player (TeamLineup.editor's own words). */
export type TraitRefusal =
  | 'traitIneligibleSlotToast'
  | 'postponedAssignToast'
  | 'twoCaptainsToast'
  | 'pickPlayedToast'
  | 'traitAlreadyHeldToast'
  | 'captainLockedToast';

/**
 * The lineup being edited: drag a player onto another spot (a swap with
 * whoever is there), drag a pick (captain, a trait card) onto a player or
 * choose him for it, play a booster. The rules are the site's own
 * (shared/features/lineup): positions, the bench, two picks a player, and
 * who has already played this round.
 */
/** A player bought in the editor, not saved yet. */
export type StagedPlayer = AvailablePlayer & { price: number };

export function useLineupEditor({
  lineup,
  roster,
  canBuy,
  coach: savedCoach,
  budgetRemaining,
  transfers,
}: {
  lineup: Lineup;
  roster: RosterPlayer[];
  // A Classic team buys and sells its own players.
  canBuy: boolean;
  // The coach as saved (null: none yet).
  coach: Coach | undefined;
  // What's left to spend (null: no budget, as Superstar).
  budgetRemaining: number | null;
  // This round's transfers so far and the limit (null: none counted).
  transfers: { used: number; limit: number | null } | null;
}) {
  const initial = useMemo(() => buildInitialDraft(lineup, roster), [lineup, roster]);
  const [edited, setEdited] = useState<{
    from: LineupDraft;
    draft: LineupDraft;
    staged: Map<number, StagedPlayer>;
    // Another coach picked (null: none), not saved yet.
    coach?: Coach;
  } | null>(null);
  // The player being dragged, and the one whose actions are open.
  const [dragging, setDragging] = useState<number | null>(null);
  const [focused, setFocused] = useState<number | null>(null);
  const [blocked, setBlocked] = useState(false);
  // The pick being dragged, and why the last one couldn't go where it was let go.
  const [draggingTrait, setDraggingTrait] = useState<PitchTraitKey | null>(null);
  const [refusal, setRefusal] = useState<TraitRefusal | null>(null);

  // A new lineup from the API (saved, refetched) starts the editor over.
  const current = edited?.from === initial ? edited : null;
  const draft = current?.draft ?? initial;
  const staged = useMemo(() => current?.staged ?? new Map<number, StagedPlayer>(), [current]);
  const pickedCoach = current?.coach;
  // The coach as he stands in the editor: the one picked, else the saved one.
  const coach = pickedCoach !== undefined ? pickedCoach : savedCoach;
  const update = useCallback(
    (next: LineupDraft, nextStaged?: Map<number, StagedPlayer>, nextCoach?: Coach) =>
      setEdited({
        from: initial,
        draft: next,
        staged: nextStaged ?? staged,
        coach: nextCoach !== undefined ? nextCoach : pickedCoach,
      }),
    [initial, staged, pickedCoach],
  );

  // The saved roster and the players bought since, as the cards show them.
  const players = useMemo(() => [...roster, ...[...staged.values()].map(stagedToRosterPlayer)], [roster, staged]);
  const playersById = useMemo(() => rosterById(players, lineup), [players, lineup]);
  const locked = useMemo(() => lockedPlayerIds(roster), [roster]);

  const dirty = useMemo(
    () => pickedCoach !== undefined || JSON.stringify(toSaveLineupPayload(draft)) !== JSON.stringify(toSaveLineupPayload(initial)),
    [draft, initial, pickedCoach],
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
    setRefusal(null);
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

  // The team's rules: the picks in play this round (Extra Captain's too,
  // while it's on), and whether a coach plays.
  const { rules, hasCoach, traits } = useMemo(() => editorRules(lineup, draft, canBuy), [lineup, draft, canBuy]);

  const holderOf = useCallback(
    (key: PitchTraitKey) => {
      const slot = traitHolderSlot(key, draft.slots);
      const player = slot && playersById.get(slot.playerId);
      return slot && player ? { slot, player } : null;
    },
    [draft, playersById],
  );

  /** How `key` would reach `playerId`: given, traded for his pick, or not at all. */
  const traitMove = useCallback(
    (key: PitchTraitKey, playerId: number): 'assign' | 'swap' | null => {
      const player = playersById.get(playerId);
      const slot = draft.slots.find((row) => row.playerId === playerId);
      if (!player || !slot) return null;
      if (canAssignTrait(key, player, slot)) return 'assign';
      return canSwapTrait(key, { player, slot }, holderOf(key)) ? 'swap' : null;
    },
    [draft, playersById, holderOf],
  );

  /** Gives `key` to `playerId` (trading picks when he has no room), or says why not. */
  const assignTrait = useCallback(
    (key: PitchTraitKey, playerId: number) => {
      const move = traitMove(key, playerId);
      if (move === 'swap') {
        update(swapTrait(draft, key, playerId));
      } else if (move === 'assign') {
        update(
          key === 'captain'
            ? setCaptain(draft, playerId)
            : key === 'extra_captain'
              ? setExtraCaptain(draft, playerId)
              : assignTraitCard(draft, playerId, key),
        );
      } else {
        setRefusal(refusalFor(key, playersById.get(playerId), draft.slots.find((row) => row.playerId === playerId)));
        return false;
      }
      setRefusal(null);
      return true;
    },
    [draft, playersById, traitMove, update],
  );

  /** Takes `key` off `playerId`, back to the picks still to place. */
  const removeTrait = useCallback(
    (key: PitchTraitKey, playerId: number) => {
      const player = playersById.get(playerId);
      if (!player) return;
      if (!canRemoveTrait(key, player)) {
        setRefusal('captainLockedToast');
        return;
      }
      setRefusal(null);
      update(
        key === 'captain'
          ? setCaptain(draft, null)
          : key === 'extra_captain'
            ? setExtraCaptain(draft, null)
            : removeTraitCard(draft, playerId, key),
      );
    },
    [draft, playersById, update],
  );

  const makeCaptain = useCallback(
    (playerId: number) => {
      assignTrait('captain', playerId);
      setFocused(null);
    },
    [assignTrait],
  );

  const startTraitDrag = useCallback((key: PitchTraitKey) => {
    setRefusal(null);
    setFocused(null);
    setDraggingTrait(key);
  }, []);

  /** The dragged pick let go over `playerId` (or nowhere). */
  const dropTrait = useCallback(
    (playerId: number | null) => {
      if (draggingTrait !== null && playerId !== null) assignTrait(draggingTrait, playerId);
      setDraggingTrait(null);
    },
    [draggingTrait, assignTrait],
  );

  const cancelTraitDrag = useCallback(() => setDraggingTrait(null), []);

  /** The coach's tactic for his club's game (or none, with null). */
  const setTactic = useCallback((tactic: CoachTactic | null) => update(setCoachTactic(draft, tactic)), [draft, update]);

  /** Sells a player: his spot stays empty for another (his picks go back to the rail). */
  const release = useCallback(
    (playerId: number) => {
      const nextStaged = new Map(staged);
      nextStaged.delete(playerId);
      update(removePlayerFromDraft(draft, playerId), nextStaged);
      setFocused(null);
    },
    [draft, staged, update],
  );

  /** Buys `player` into the empty `target`. */
  const buy = useCallback(
    (player: AvailablePlayer, target: SlotTarget) => {
      const nextStaged = new Map(staged);
      nextStaged.set(player.id, { ...player, price: player.price ?? 0 });
      update(placePlayerInSlot(draft, player.id, target), nextStaged);
    },
    [draft, staged, update],
  );

  /** Whether a player of these positions still fits the roster's 4 guards, 4 forwards and 2 centers. */
  const canRoster = useCallback(
    (positions: PlayerPosition[]) => canRosterPositions(draft, playersById, positions),
    [draft, playersById],
  );

  const coachChanged = (coach?.id ?? null) !== (savedCoach?.id ?? null);
  // The budget as if saved now: the sold back at their sell value, the bought charged.
  const budget = useMemo(
    () =>
      budgetRemaining === null
        ? Infinity
        : editorBudget({
            roster,
            draft,
            stagedPrices: new Map([...staged.values()].map((player) => [player.id, player.price])),
            budgetRemaining,
            savedCoach: coachChanged ? (savedCoach ?? null) : null,
            newCoachPrice: coachChanged ? (coach?.credits ?? coach?.price ?? 0) : 0,
          }),
    [roster, draft, staged, budgetRemaining, coachChanged, savedCoach, coach],
  );
  const coachId = coach?.id ?? null;
  const savedCoachId = savedCoach?.id ?? null;
  const liveTransferCount = useMemo(
    () =>
      liveTransfers(
        transfers,
        roster.map((player) => player.player.id),
        draft,
        savedCoachId,
        coachId,
      ),
    [transfers, roster, draft, savedCoachId, coachId],
  );
  // Whether the roster has to be saved first (a player sold or bought).
  const rosterChanged = useMemo(() => {
    const target = rosterPlayerIds(draft);
    const saved = new Set(roster.map((player) => player.player.id));
    return coachChanged || target.length !== saved.size || target.some((id) => !saved.has(id));
  }, [draft, roster, coachChanged]);
  const rosterComplete = !canBuy || isRosterComplete(draft, playersById, coachId);
  const overBudget = canBuy && budget < 0;

  /**
   * Picks another coach: his tactic goes (it was for the other's game),
   * and the saved one sells back at his sell value.
   */
  const changeCoach = useCallback(
    (next: Coach) => {
      const changed = (next?.id ?? null) !== (coach?.id ?? null);
      update(changed && draft.coachTactic ? setCoachTactic(draft, null) : draft, staged, next);
    },
    [coach, draft, staged, update],
  );

  /** Plays a booster this round (or none, with null). */
  const setBooster = useCallback((card: BoostCard | null) => update(setBoostCard(draft, card)), [draft, update]);

  // What Save waits for: every pick in play placed, no one holding more than two.
  const overloaded = useMemo(() => overloadedPlayerNames(draft, playersById), [draft, playersById]);
  const missingTraits = useMemo(() => unplacedTraits(traits, draft.slots), [traits, draft]);
  // A coach plays with a tactic: Save waits for one while it can still be
  // picked (once his club's game is on, it can't).
  const missingTactic = Boolean(hasCoach && coach && !draft.coachTactic && !coach.locked);
  const canSave =
    allTraitsAssigned(draft, rules?.traits) && overloaded.length === 0 && !missingTactic && rosterComplete && !overBudget;

  const discard = useCallback(() => {
    setEdited(null);
    setFocused(null);
    setDragging(null);
    setDraggingTrait(null);
    setRefusal(null);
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
    rules,
    hasCoach,
    traits,
    holderOf,
    traitMove,
    assignTrait,
    removeTrait,
    draggingTrait,
    startTraitDrag,
    dropTrait,
    cancelTraitDrag,
    refusal,
    setBooster,
    setTactic,
    canBuy,
    release,
    buy,
    canRoster,
    budget,
    transfers: liveTransferCount,
    rosterChanged,
    rosterComplete,
    overBudget,
    coachId,
    coach,
    coachChanged,
    changeCoach,
    missingTactic,
    overloaded,
    missingTraits,
    canSave,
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

// Why `key` can't go to this player, in the order the site checks it.
function refusalFor(
  key: PitchTraitKey,
  player: RosterPlayer | undefined,
  slot: { slot: string; isCaptain: boolean; isExtraCaptain?: boolean } | undefined,
): TraitRefusal {
  // Reserves hold no picks.
  if (!player || !slot || slot.slot === 'reserve') return 'traitIneligibleSlotToast';
  if (player.postponed) return 'postponedAssignToast';
  if ((key === 'captain' && slot.isExtraCaptain) || (key === 'extra_captain' && slot.isCaptain)) {
    return 'twoCaptainsToast';
  }
  if (player.locked) return 'pickPlayedToast';
  return 'traitAlreadyHeldToast';
}

// A player bought but not saved, shaped as a roster player for his card:
// no round to score yet, so his price shows (as the site's staged player).
function stagedToRosterPlayer(staged: StagedPlayer): RosterPlayer {
  return {
    id: -staged.id,
    team_id: 0,
    purchase_price: staged.price,
    acquired_at: '',
    released_at: null,
    locked: false,
    postponed: false,
    round_points: null,
    credits: staged.price,
    round_game: staged.round_game ? { ...staged.round_game, opponent: { ...staged.round_game.opponent, name: '' } } : null,
    player: {
      id: staged.id,
      name: staged.name,
      position: staged.position,
      secondary_position: staged.secondary_position ?? null,
      jersey_number: staged.jersey_number ?? null,
      status: staged.status,
      euroleague_team: staged.euroleague_team,
    },
  };
}
