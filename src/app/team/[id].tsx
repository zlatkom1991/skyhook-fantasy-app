import { Stack, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, RefreshControl, StyleSheet, useWindowDimensions, View } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';

import { DragLayer, useLineupDrag, type ViewHandle } from '@/components/lineup/drag';
import { benchCardSize, FormationPicker, LineupBench, LineupCourt } from '@/components/lineup/lineup-court';
import { BoosterGrid, BoosterSheet } from '@/components/lineup/boosters';
import { PickArt, TacticSheet, TraitRail, TraitSheet } from '@/components/lineup/picks';
import { picksOf, PlayerCard } from '@/components/lineup/player-card';
import { CARD } from '@/features/lineup/court-layout';
import { AppText, Button } from '@/components/ui';
import { useGetLineupQuery, useGetRosterQuery, useSaveLineupMutation } from '@/features/lineup/lineupApi';
import { useLineupEditor } from '@/features/lineup/use-lineup-editor';
import { useGetTeamQuery } from '@/features/teams/teamsApi';
import type { TeamDetail } from '@/features/teams/types';
import type { PitchTraitKey } from '@/shared/features/lineup/pitch-trait-catalog';
import { pitchTraitEntry } from '@/shared/features/lineup/pitch-trait-catalog';
import { canRemoveTrait } from '@/shared/features/lineup/trait-swap';
import type { BoostCard, Lineup } from '@/shared/features/lineup/types';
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
      <Stack.Screen options={{ title: team.data?.name ?? '' }} />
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
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // A Classic team buys its own players (a draft team's come from its league).
  const canBuy = team.format === 'points' || team.format === 'superstar';
  const editor = useLineupEditor(lineup, roster, canBuy, coach);
  const [tab, setTab] = useState<'traits' | 'boosters'>('traits');
  const [openPick, setOpenPick] = useState<PitchTraitKey | null>(null);
  const [openBooster, setOpenBooster] = useState<BoostCard | null>(null);
  const [tacticOpen, setTacticOpen] = useState(false);
  const root = useRef<ViewHandle>(null);
  const drag = useLineupDrag(editor, root);
  const [save, saving] = useSaveLineupMutation();
  const [error, setError] = useState<string | null>(null);

  const round = team.season.current_round;
  const live = useRoundLive(round);
  // While a game is on the lineup holds. Between game days it opens again
  // for whoever hasn't played (the shared rules keep the rest in place).
  const readOnly = !round || round.status === 'finalized' || live;
  // Boosters can't change once the round is under way (picks can, between
  // game days, for whoever hasn't played).
  const roundLocked = round?.status === 'locked';
  const focused = editor.focused !== null ? editor.playersById.get(editor.focused) : undefined;
  const focusedSlot = editor.draft.slots.find((slot) => slot.playerId === editor.focused);
  const dragged = editor.dragging !== null ? editor.playersById.get(editor.dragging) : undefined;
  const draggedSlot = editor.draft.slots.find((slot) => slot.playerId === editor.dragging);

  /** Saves the lineup; whether it went through. */
  const onSave = async () => {
    setError(null);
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
  usePreventRemove(editor.dirty && !leaving, ({ repeat }) => {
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

  return (
    <View ref={root} collapsable={false} style={{ flex: 1 }}>
      <ScrollView
        // The page holds still while a player or a pick is dragged.
        scrollEnabled={editor.dragging === null && editor.draggingTrait === null}
        contentContainerStyle={{ paddingBottom: 140 + insets.bottom }}
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.muted} />}>
        <View style={styles.head}>
          <AppText weight="semibold" size={17}>
            {round ? tLineup('roundSubtitle', { number: round.round_number }) : ''}
          </AppText>
          {round ? <LockLine round={round} live={live} /> : null}
        </View>

        <View style={styles.pad}>
          <FormationPicker editor={editor} disabled={readOnly} />
          {editor.blocked ? (
            <AppText size={13} style={{ color: colors.destructive }}>
              {tLineup('editor.formationBlocked')}
            </AppText>
          ) : null}
        </View>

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
              coach={coach}
              width={width - 32}
              readOnly={readOnly}
              onOpen={setOpenPick}
              onOpenTactic={() => setTacticOpen(true)}
            />
          ) : (
            <BoosterGrid editor={editor} lineup={lineup} onOpen={setOpenBooster} />
          )}
        </View>

        <LineupCourt editor={editor} drag={drag} jersey={team.jersey} court={team.court} width={width} readOnly={readOnly} />

        <View style={[styles.pad, { paddingTop: 16 }]}>
          <LineupBench
            editor={editor}
            drag={drag}
            coach={editor.hasCoach ? { coach: coach ?? null, suit: team.coach_suit } : undefined}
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

      <TraitSheet editor={editor} pick={openPick} readOnly={readOnly} onClose={() => setOpenPick(null)} />
      <TacticSheet
        editor={editor}
        coach={coach}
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

      {(focused && !readOnly) || editor.dirty || error || editor.refusal ? (
        <View style={[styles.bar, { paddingBottom: 12 + insets.bottom }]}>
          {focused && focusedSlot && !readOnly ? (
            <>
              <AppText weight="semibold" numberOfLines={1}>
                {focused.player.name}
              </AppText>
              {/* His picks, each taken off with a tap (back to the rail). */}
              {picksOf(focusedSlot).length > 0 ? (
                <View style={styles.chips}>
                  {picksOf(focusedSlot).map((key) => {
                    const removable = canRemoveTrait(key, focused);
                    return (
                      <Pressable
                        key={key}
                        accessibilityRole="button"
                        disabled={!removable}
                        onPress={() => editor.removeTrait(key, focused.player.id)}
                        style={[styles.chip, !removable && { opacity: 0.5 }]}>
                        <AppText size={13} weight="semibold">
                          {tLineup(pitchTraitEntry(key)?.nameKey ?? 'captain')}
                        </AppText>
                        {removable ? (
                          <AppText size={13} tone="muted">
                            ✕
                          </AppText>
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
              <View style={styles.actions}>
                {!focusedSlot.isCaptain && focusedSlot.slot !== 'reserve' ? (
                  <Button
                    label={tLineup('editor.makeCaptain')}
                    variant="secondary"
                    onPress={() => editor.makeCaptain(focused.player.id)}
                    style={{ flex: 1 }}
                  />
                ) : null}
                <Button
                  label={tLineup('editor.cancel')}
                  variant="secondary"
                  onPress={() => editor.setFocused(null)}
                  style={{ flex: 1 }}
                />
              </View>
            </>
          ) : (
            <>
              {error || editor.refusal ? (
                <AppText size={13} style={{ color: colors.destructive }}>
                  {error ?? tLineup(`editor.${editor.refusal}`)}
                </AppText>
              ) : null}
              {/* What Save waits for: the picks still to place, a player holding too many. */}
              {editor.dirty && editor.overloaded.length > 0 ? (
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
                    loading={saving.isLoading}
                    disabled={!editor.canSave}
                    style={{ flex: 1 }}
                  />
                </View>
              ) : null}
            </>
          )}
        </View>
      ) : null}
    </View>
  );
}

/** "Locks in 1d 4h", or that it's on. */
function LockLine({ round, live }: { round: Round; live: boolean }) {
  const t = useTranslations('App.team');
  const now = useNow();
  if (round.status !== 'upcoming' || live) {
    return (
      <AppText tone="muted" size={13}>
        {t(live ? 'locked' : round.status === 'finalized' ? 'over' : 'betweenDays')}
      </AppText>
    );
  }
  const ms = new Date(round.locks_at).getTime() - now;
  const hours = Math.max(0, Math.floor(ms / 3_600_000));
  return (
    <AppText tone="muted" size={13}>
      {t('locksIn', { days: Math.floor(hours / 24), hours: hours % 24 })}
    </AppText>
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

function Center({ children }: { children: React.ReactNode }) {
  return <View style={styles.center}>{children}</View>;
}

// The API's own message for a refused save (a 422), when it sends one.
function apiMessage(error: unknown): string | null {
  const data = (error as { data?: { message?: unknown } } | undefined)?.data;
  return typeof data?.message === 'string' ? data.message : null;
}

const styles = StyleSheet.create({
  head: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12, gap: 2 },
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
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.row,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
});
