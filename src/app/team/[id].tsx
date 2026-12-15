import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, RefreshControl, StyleSheet, useWindowDimensions, View } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';

import { DragLayer, useLineupDrag, type ViewHandle } from '@/components/lineup/drag';
import { benchCardSize, LineupBench, LineupCourt } from '@/components/lineup/lineup-court';
import { ChallengeChip } from '@/components/challenges/challenge-chip';
import { LiveBar, TransfersSheet } from '@/components/lineup/live-bar';
import { RoundPromptStrip } from '@/components/round-prompt/round-prompt';
import { RoundPicker } from '@/components/lineup/round-picker';
import { RoundView } from '@/components/lineup/round-view';
import { CourtHeader, StatusBar } from '@/components/lineup/status-bar';
import { ActiveBooster, BoosterGrid, BoosterSheet } from '@/components/lineup/boosters';
import { PickArt, TacticSheet, TraitRail, TraitSheet } from '@/components/lineup/picks';
import { PlayerCard } from '@/components/lineup/player-card';
import { CoachSheet } from '@/components/player/coach-sheet';
import { PlayerSheet, sheetPlayerOf, type SheetAction } from '@/components/player/player-sheet';
import { ModeTabs, TransferPlanEditor } from '@/components/transfers/plan-editor';
import { CARD } from '@/features/lineup/court-layout';
import { AppText, Button } from '@/components/ui';
import { MarketSheet } from '@/components/lineup/market';
import {
  useGetLineupQuery,
  useGetRosterQuery,
  useSaveLineupMutation,
  useSaveRosterMutation,
} from '@/features/lineup/lineupApi';
import { useLineupEditor } from '@/features/lineup/use-lineup-editor';
import { useGetTeamQuery } from '@/features/teams/teamsApi';
import type { TeamDetail } from '@/features/teams/types';
import type { PitchTraitKey } from '@/shared/features/lineup/pitch-trait-catalog';
import type { BoostCard, Lineup } from '@/shared/features/lineup/types';
import type { SlotTarget } from '@/shared/features/lineup/draft';
import { draftSlotSplit } from '@/shared/features/round-history/points-split';
import { formatCredits } from '@/shared/features/players/credits';
import type { Coach, RosterPlayer } from '@/shared/features/roster/types';
import { colors, radius } from '@/lib/theme';

export default function TeamScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const teamId = Number(id);
  const t = useTranslations('App.team');
  // While the round is under way, the team refreshes on its own: a game
  // day ending opens the lineup again, the next one closes it.
  const team = useGetTeamQuery(teamId);
  useGetTeamQuery(teamId, {
    pollingInterval: 60_000,
    skipPollingIfUnfocused: true,
    skip: team.data?.season.current_round?.status !== 'locked',
  });
  const roundId = team.data?.season.current_round_id ?? null;
  const key = { teamId, roundId: roundId ?? 0 };
  const lineup = useGetLineupQuery(key, { skip: roundId === null });
  const roster = useGetRosterQuery(key, { skip: roundId === null });

  const loading = team.isLoading || lineup.isLoading || roster.isLoading;
  const failed = team.isError || lineup.isError || roster.isError;

  return (
    <>
      <Stack.Screen
        options={{
          title: team.data?.name ?? '',
          // Its leagues, and the round's challenges (Classic teams), across from the name.
          headerRight: team.data
            ? () => (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  {team.data?.format === 'points' ? <ChallengeChip /> : null}
                  <LeaguesButton team={team.data!} label={t('leagues')} />
                </View>
              )
            : undefined,
        }}
      />
      {loading ? (
        <Center>
          <ActivityIndicator color={colors.muted} />
        </Center>
      ) : failed ? (
        <Center>
          <AppText tone="muted">{t('error')}</AppText>
          <Button
            label={t('retry')}
            variant="secondary"
            onPress={() => {
              team.refetch();
              if (roundId !== null) {
                lineup.refetch();
                roster.refetch();
              }
            }}
          />
        </Center>
      ) : team.data && roundId === null ? (
        <Center>
          <AppText tone="muted">{t('noRound')}</AppText>
        </Center>
      ) : team.data && lineup.data && roster.data ? (
        <Editor
          team={team.data}
          lineup={lineup.data}
          roster={roster.data.players}
          coach={roster.data.coach}
          refreshing={(team.isFetching || lineup.isFetching || roster.isFetching) && !loading}
          onRefresh={() => {
            team.refetch();
            lineup.refetch();
            roster.refetch();
          }}
        />
      ) : null}
    </>
  );
}

function Editor({
  team,
  lineup,
  roster,
  coach,
  refreshing,
  onRefresh,
}: {
  team: TeamDetail;
  lineup: Lineup;
  roster: RosterPlayer[];
  coach: Coach | undefined;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const t = useTranslations('App.team');
  const tLineup = useTranslations('TeamLineup');
  const tTransfers = useTranslations('Transfers.editor');
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // A Classic team buys its own players (a draft team's come from its league).
  const canBuy = team.format === 'points' || team.format === 'superstar';
  const editor = useLineupEditor({
    lineup,
    roster,
    canBuy,
    coach,
    // Superstar has no budget.
    budgetRemaining: team.format === 'superstar' ? null : team.budget_remaining,
    transfers: team.transfers,
  });
  const [buyInto, setBuyInto] = useState<SlotTarget | null>(null);
  const [tab, setTab] = useState<'traits' | 'boosters'>('traits');
  const [openPick, setOpenPick] = useState<PitchTraitKey | null>(null);
  const [openBooster, setOpenBooster] = useState<BoostCard | null>(null);
  const [tacticOpen, setTacticOpen] = useState(false);
  const [coachOpen, setCoachOpen] = useState(false);
  const root = useRef<ViewHandle>(null);
  const drag = useLineupDrag(editor, root);
  const [save, saving] = useSaveLineupMutation();
  const [saveRoster, savingRoster] = useSaveRosterMutation();
  const [error, setError] = useState<string | null>(null);

  const round = team.season.current_round;
  const live = useRoundLive(round);
  // While a game is on the lineup holds. Between game days it opens again
  // for whoever hasn't played (the shared rules keep the rest in place).
  const readOnly = !round || round.status === 'finalized' || live;
  // Another round looked back at (null: the current one: the editor, or
  // the round's live view while a game is on).
  const [pastRound, setPastRound] = useState<number | null>(null);
  const [roundsOpen, setRoundsOpen] = useState(false);
  const shownRound = pastRound ?? (live ? lineup.round_id : null);
  // Boosters can't change once the round is under way (picks can, between
  // game days, for whoever hasn't played).
  const roundLocked = round?.status === 'locked';
  const focused = editor.focused !== null ? editor.playersById.get(editor.focused) : undefined;
  const dragged = editor.dragging !== null ? editor.playersById.get(editor.dragging) : undefined;
  const draggedSlot = editor.draft.slots.find((slot) => slot.playerId === editor.dragging);
  // A draft team's transfers mode: the plan open ('new' for a new one),
  // or null for the lineup.
  const isDraft = team.format === 'draft';
  const [plan, setPlan] = useState<number | 'new' | null>(null);
  // A new plan that starts by selling this player (from his sheet).
  const [sellFirst, setSellFirst] = useState<number | undefined>(undefined);
  const [planDirty, setPlanDirty] = useState(false);
  // The round's transfers, listed from the status bar.
  const [transfersOpen, setTransfersOpen] = useState(false);
  // The save bar's height, for the live bar to float over it.
  const [saveBarHeight, setSaveBarHeight] = useState(0);

  /** Saves the lineup; whether it went through. */
  const onSave = async () => {
    setError(null);
    // A player sold or bought: the roster goes first, then the lineup on it.
    if (editor.rosterChanged && editor.coachId !== null) {
      const saved = await saveRoster({
        teamId: team.id,
        player_ids: editor.draft.slots.map((slot) => slot.playerId),
        coach_euroleague_team_id: editor.coachId,
        boost_card_activated: editor.draft.boostCardActivated,
      });
      if ('error' in saved) {
        setError(apiMessage(saved.error) ?? tLineup('editor.genericError'));
        return false;
      }
    }
    const result = await save({ teamId: team.id, roundId: lineup.round_id, body: editor.payload() });
    if ('error' in result) {
      setError(apiMessage(result.error) ?? tLineup('editor.genericError'));
      return false;
    }
    return true;
  };

  // Leaving with changes not saved asks first: stay, leave them, or save
  // and leave.
  const [leaving, setLeaving] = useState(false);
  usePreventRemove((editor.dirty || planDirty) && !leaving, ({ repeat }) => {
    if (plan !== null) {
      // An unsaved plan: stay or leave it (it saves from its own card).
      Alert.alert(tLineup('unsavedChanges.title'), t('unsavedText'), [
        { text: tLineup('unsavedChanges.stay'), style: 'cancel' },
        {
          text: tLineup('unsavedChanges.leave'),
          style: 'destructive',
          onPress: () => {
            setLeaving(true);
            repeat();
          },
        },
      ]);
      return;
    }
    const leave = () => {
      setLeaving(true);
      repeat();
    };
    Alert.alert(tLineup('unsavedChanges.title'), t('unsavedText'), [
      { text: tLineup('unsavedChanges.stay'), style: 'cancel' },
      { text: tLineup('unsavedChanges.leave'), style: 'destructive', onPress: leave },
      { text: t('saveAndLeave'), onPress: async () => (await onSave()) && leave() },
    ]);
  });

  // Another plan, or back to the lineup: an unsaved plan asks first
  // (`force`: just saved or deleted, nothing to lose).
  const goTo = (next: number | 'new' | null, sell?: number, force = false) => {
    const go = () => {
      setPlanDirty(false);
      setSellFirst(sell);
      setPlan(next);
    };
    if (force || !planDirty || next === plan) {
      go();
      return;
    }
    Alert.alert(tLineup('unsavedChanges.title'), t('unsavedText'), [
      { text: tLineup('unsavedChanges.stay'), style: 'cancel' },
      { text: tLineup('unsavedChanges.leave'), style: 'destructive', onPress: go },
    ]);
  };
  const inTransfers = plan !== null;
  const saveBarShown = !inTransfers && Boolean(editor.dirty || error || editor.refusal);

  const focusedActions: SheetAction[] = [];
  if (focused && canBuy && !readOnly && !focused.locked) {
    focusedActions.push({
      label: t('sellFor', {
        amount: formatCredits(focused.sell_price ?? focused.purchase_price ?? focused.credits ?? 0),
      }),
      variant: 'danger',
      onPress: () => editor.release(focused.player.id),
    });
  }
  if (focused && isDraft && focused.id > 0) {
    // A draft team sells through a plan: a new one opens with him on sale.
    focusedActions.push({
      label: tTransfers('action.sell'),
      variant: 'danger',
      onPress: () => {
        const id = focused.player.id;
        editor.setFocused(null);
        // After his sheet is gone: the plan opens the market for his replacement.
        setTimeout(() => goTo('new', id), 400);
      },
    });
  }

  return (
    <View ref={root} collapsable={false} style={{ flex: 1 }}>
      <ScrollView
        // The page holds still while a player or a pick is dragged.
        scrollEnabled={editor.dragging === null && editor.draggingTrait === null}
        contentContainerStyle={{ paddingBottom: 140 + insets.bottom }}
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.muted} />}>
        {isDraft ? (
          <View style={[styles.pad, { paddingTop: 8, paddingBottom: inTransfers ? 12 : 0 }]}>
            <ModeTabs teamId={team.id} transfers={inTransfers} onChange={(on) => goTo(on ? (plan ?? 'new') : null)} />
          </View>
        ) : null}
        {inTransfers ? (
          <TransferPlanEditor
            teamId={team.id}
            jersey={team.jersey}
            suit={team.coach_suit}
            court={team.court}
            width={width}
            active={plan}
            initialSell={plan === 'new' ? sellFirst : undefined}
            leagueId={team.leagues?.[0]?.id ?? null}
            onSelect={(next, force) => goTo(next, undefined, force)}
            onDirtyChange={setPlanDirty}
          />
        ) : null}
        {shownRound !== null && !inTransfers ? (
          <RoundView
            teamId={team.id}
            roundId={shownRound}
            live={pastRound === null && live}
            jersey={team.jersey}
            suit={team.coach_suit}
            court={team.court}
            width={width}
            onPickRound={() => setRoundsOpen(true)}
            own={{
              transfers: canBuy ? team.transfers : null,
              budget: team.format === 'points' ? team.budget_remaining : null,
            }}
          />
        ) : null}
        {/* Kept mounted while another round is shown, so unsaved edits stay. */}
        <View style={shownRound !== null || inTransfers ? { display: 'none' } : undefined}>
        {round ? (
          <View style={[styles.pad, { paddingTop: 8 }]}>
            <StatusBar
              roundNumber={round.round_number}
              status={round.status}
              locksAt={round.locks_at}
              games={roster.map((player) => player.round_game)}
              roundPoints={team.current_round_points}
              seasonPoints={team.season_points}
              budget={canBuy ? editor.budget : null}
              transfers={canBuy ? editor.transfers : null}
              onPickRound={() => setRoundsOpen(true)}
              onViewTransfers={() => setTransfersOpen(true)}
            />
            {/* A later day's reminder of the round's duels. */}
            {team.format === 'points' ? <RoundPromptStrip /> : null}
            {/* Between game days: who may still move. */}
            {round.status === 'locked' && !readOnly ? (
              <AppText tone="muted" size={12}>
                {t('betweenDays')}
              </AppText>
            ) : null}
          </View>
        ) : null}

        <View style={styles.pad}>
          <View style={styles.tabs}>
            {(['traits', 'boosters'] as const).map((key) => (
              <Pressable
                key={key}
                accessibilityRole="tab"
                accessibilityState={{ selected: tab === key }}
                onPress={() => setTab(key)}
                style={[styles.tab, tab === key && styles.tabActive]}>
                <AppText weight="semibold" size={13} tone={tab === key ? 'default' : 'muted'}>
                  {tLineup(`editor.toolbarTabs.${key}`)}
                </AppText>
              </Pressable>
            ))}
          </View>
          {tab === 'traits' ? (
            <TraitRail
              editor={editor}
              drag={drag}
              coach={editor.coach}
              width={width - 32}
              readOnly={readOnly}
              onOpen={setOpenPick}
              onOpenTactic={() => setTacticOpen(true)}
            />
          ) : (
            <BoosterGrid editor={editor} lineup={lineup} onOpen={setOpenBooster} />
          )}
        </View>

        <View style={[styles.pad, { paddingBottom: editor.draft.boostCardActivated ? 8 : 0 }]}>
          <ActiveBooster editor={editor} canChange={!readOnly && !roundLocked} />
        </View>

        <View style={[styles.pad, { gap: 4 }]}>
          <CourtHeader formation={editor.draft.formation} disabled={readOnly} onChange={editor.changeFormation} />
          {editor.blocked ? (
            <AppText size={13} style={{ color: colors.destructive }}>
              {tLineup('editor.formationBlocked')}
            </AppText>
          ) : null}
        </View>

        <LineupCourt editor={editor} drag={drag} onBuy={canBuy ? setBuyInto : undefined} jersey={team.jersey} court={team.court} width={width} readOnly={readOnly} />

        <View style={[styles.pad, { paddingTop: 16 }]}>
          <LineupBench
            editor={editor}
            drag={drag}
            onBuy={canBuy ? setBuyInto : undefined}
            coach={
              editor.hasCoach
                ? { coach: editor.coach ?? null, suit: team.coach_suit, onPress: () => setCoachOpen(true) }
                : undefined
            }
            jersey={team.jersey} width={width - 32} readOnly={readOnly} />
          {!readOnly ? (
            <AppText tone="muted" size={13}>
              {t('dragHint')}
            </AppText>
          ) : null}
          {!lineup.persisted && !readOnly ? (
            <AppText tone="muted" size={13}>
              {t('notSaved')}
            </AppText>
          ) : null}
        </View>
        </View>
      </ScrollView>

      {dragged && draggedSlot ? (
        <DragLayer drag={drag}>
          <PlayerCard
            player={dragged}
            jersey={team.jersey}
            // As big as where he was picked up from.
            size={draggedSlot.slot === 'bench' || draggedSlot.slot === 'reserve' ? benchCardSize(width - 32) : CARD}
            slot={draggedSlot}
            state="idle"
          />
        </DragLayer>
      ) : null}
      {editor.draggingTrait ? (
        <DragLayer drag={drag}>
          <PickArt pick={editor.draggingTrait} />
        </DragLayer>
      ) : null}

      <MarketSheet
        editor={editor}
        target={buyInto}
        teamId={team.id}
        seasonId={team.season.id}
        roundId={lineup.round_id}
        jersey={team.jersey}
        onClose={() => setBuyInto(null)}
      />
      <RoundPicker
        open={roundsOpen}
        teamId={team.id}
        currentId={lineup.round_id}
        shownId={shownRound ?? lineup.round_id}
        onPick={(id) => {
          setRoundsOpen(false);
          setPastRound(id === lineup.round_id ? null : id);
        }}
        onClose={() => setRoundsOpen(false)}
      />
      <TraitSheet editor={editor} pick={openPick} readOnly={readOnly} onClose={() => setOpenPick(null)} />
      <CoachSheet
        open={coachOpen}
        editor={editor}
        teamId={team.id}
        seasonId={team.season.id}
        roundId={lineup.round_id}
        jersey={team.jersey}
        suit={team.coach_suit}
        readOnly={readOnly}
        // After the coach's sheet is gone: iOS won't show one sheet while another leaves.
        onOpenTactic={() => setTimeout(() => setTacticOpen(true), 400)}
        onClose={() => setCoachOpen(false)}
      />
      <TacticSheet
        editor={editor}
        coach={editor.coach}
        open={tacticOpen}
        readOnly={readOnly}
        onClose={() => setTacticOpen(false)}
      />
      <BoosterSheet
        editor={editor}
        lineup={lineup}
        card={openBooster}
        roundLocked={roundLocked}
        readOnly={readOnly}
        onClose={() => setOpenBooster(null)}
      />

      {/* A tap on a player: the site's player dialog, his actions and picks. */}
      <PlayerSheet
        player={focused ? sheetPlayerOf(focused) : null}
        teamId={team.id}
        jersey={team.jersey}
        editor={readOnly ? undefined : editor}
        initialTab={focused?.locked ? 'game' : 'overview'}
        roundSplit={draftSlotSplit(
          editor.draft.slots.find((slot) => slot.playerId === focused?.player.id),
          focused ?? null,
        )}
        live={roundLocked}
        actions={focusedActions}
        onClose={() => editor.setFocused(null)}
      />

      {/* While the round is on (live, or between game days): its points so far. */}
      {round?.status === 'locked' && pastRound === null && !inTransfers ? (
        <LiveBar
          teamId={team.id}
          roundId={lineup.round_id}
          live={live}
          bottom={(saveBarShown && saveBarHeight > 0 ? saveBarHeight : insets.bottom) + 10}
        />
      ) : null}
      <TransfersSheet
        teamId={team.id}
        roundId={lineup.round_id}
        open={transfersOpen}
        onClose={() => setTransfersOpen(false)}
      />

      {saveBarShown ? (
        <View
          onLayout={(event) => setSaveBarHeight(event.nativeEvent.layout.height)}
          style={[styles.bar, { paddingBottom: 12 + insets.bottom }]}>
              {error || editor.refusal ? (
            <AppText size={13} style={{ color: colors.destructive }}>
              {error ?? tLineup(`editor.${editor.refusal}`)}
            </AppText>
          ) : null}
          {/* What Save waits for: a full roster in budget, the picks placed, no one holding too many. */}
          {editor.dirty && !editor.rosterComplete ? (
            <AppText size={13} tone="muted">
              {t('rosterIncomplete')}
            </AppText>
          ) : editor.dirty && editor.overBudget ? (
            <AppText size={13} style={{ color: colors.destructive }}>
              {t('overBudget')}
            </AppText>
          ) : editor.dirty && editor.overloaded.length > 0 ? (
            <AppText size={13} style={{ color: colors.destructive }}>
              {tLineup('editor.tooManyTraits', { players: editor.overloaded.join(', ') })}
            </AppText>
          ) : editor.dirty && (editor.missingTraits.length > 0 || editor.missingTactic) ? (
            <AppText size={13} tone="muted">
              {tLineup('editor.traitsMissing', {
                traits: [
                  ...editor.missingTraits.map((entry) => tLineup(entry.nameKey)),
                  ...(editor.missingTactic ? [tLineup('coachTactic.title')] : []),
                ].join(', '),
              })}
            </AppText>
          ) : null}
          {editor.dirty ? (
            <View style={styles.actions}>
              <Button label={t('discard')} variant="secondary" onPress={editor.discard} style={{ flex: 1 }} />
              <Button
                label={tLineup('editor.save')}
                onPress={onSave}
                loading={saving.isLoading || savingRoster.isLoading}
                disabled={!editor.canSave}
                style={{ flex: 1 }}
              />
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

type Round = NonNullable<TeamDetail['season']['current_round']>;

/** A game of the round is on: the API says so, or its first tip-off has passed. */
function useRoundLive(round: Round | null): boolean {
  const now = useNow();
  const tippedOff = round?.status === 'upcoming' && Date.parse(round.locks_at) <= now;
  return Boolean(round?.live) || tippedOff;
}

/** The time, a minute at a time. */
function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/**
 * The team's leagues from its header: a draft team's one league straight
 * away, a Classic team's list (its places in each).
 */
function LeaguesButton({ team, label }: { team: TeamDetail; label: string }) {
  const only = team.format !== 'points' && team.leagues?.length === 1 ? team.leagues[0] : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      onPress={() =>
        only
          ? router.push({ pathname: '/leagues/[id]', params: { id: only.id, team: team.id } })
          : router.push({ pathname: '/leagues', params: { team: team.id } })
      }
      style={({ pressed }) => [styles.leagues, pressed && { opacity: 0.7 }]}>
      <Ionicons name="trophy-outline" size={16} color={colors.foreground} />
    </Pressable>
  );
}

function Center({ children }: { children: React.ReactNode }) {
  return <View style={styles.center}>{children}</View>;
}

// The API's own message for a refused save (a 422), when it sends one.
function apiMessage(error: unknown): string | null {
  const data = (error as { data?: { message?: unknown } } | undefined)?.data;
  return typeof data?.message === 'string' ? data.message : null;
}

const styles = StyleSheet.create({
  leagues: {
    width: 30,
    height: 30,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pad: { paddingHorizontal: 16, paddingBottom: 12, gap: 8 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 10,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  actions: { flexDirection: 'row', gap: 10 },
  tabs: { flexDirection: 'row', backgroundColor: colors.row, borderRadius: radius.sm, padding: 3 },
  tab: { flex: 1, height: 30, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm - 2 },
  tabActive: { backgroundColor: colors.surface },
});
