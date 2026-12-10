import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';

import { FormationPicker, LineupBench, LineupCourt } from '@/components/lineup/lineup-court';
import { AppText, Button } from '@/components/ui';
import { useGetLineupQuery, useGetRosterQuery, useSaveLineupMutation } from '@/features/lineup/lineupApi';
import { useLineupEditor } from '@/features/lineup/use-lineup-editor';
import { useGetTeamQuery } from '@/features/teams/teamsApi';
import type { TeamDetail } from '@/features/teams/types';
import type { Lineup } from '@/shared/features/lineup/types';
import type { RosterPlayer } from '@/shared/features/roster/types';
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
  refreshing,
  onRefresh,
}: {
  team: TeamDetail;
  lineup: Lineup;
  roster: RosterPlayer[];
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const t = useTranslations('App.team');
  const tLineup = useTranslations('TeamLineup');
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const editor = useLineupEditor(lineup, roster);
  const [save, saving] = useSaveLineupMutation();
  const [error, setError] = useState<string | null>(null);

  const round = team.season.current_round;
  const live = useRoundLive(round);
  // While a game is on the lineup holds. Between game days it opens again
  // for whoever hasn't played (the shared rules keep the rest in place).
  const readOnly = !round || round.status === 'finalized' || live;
  const selected = editor.selected !== null ? editor.playersById.get(editor.selected) : undefined;
  const selectedSlot = editor.draft.slots.find((slot) => slot.playerId === editor.selected);

  const onSave = async () => {
    setError(null);
    const result = await save({ teamId: team.id, roundId: lineup.round_id, body: editor.payload() });
    if ('error' in result) setError(apiMessage(result.error) ?? tLineup('editor.genericError'));
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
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

        <LineupCourt editor={editor} jersey={team.jersey} court={team.court} width={width} readOnly={readOnly} />

        <View style={[styles.pad, { paddingTop: 16 }]}>
          <LineupBench editor={editor} jersey={team.jersey} width={width - 32} readOnly={readOnly} />
          {!lineup.persisted && !readOnly ? (
            <AppText tone="muted" size={13}>
              {t('notSaved')}
            </AppText>
          ) : null}
        </View>
      </ScrollView>

      {selected || editor.dirty || error ? (
        <View style={[styles.bar, { paddingBottom: 12 + insets.bottom }]}>
          {selected && selectedSlot ? (
            <>
              <AppText weight="semibold" numberOfLines={1}>
                {t('moving', { name: selected.player.name })}
              </AppText>
              <View style={styles.actions}>
                {!selectedSlot.isCaptain && selectedSlot.slot !== 'reserve' ? (
                  <Button
                    label={tLineup('editor.makeCaptain')}
                    variant="secondary"
                    onPress={() => editor.makeCaptain(selected.player.id)}
                    style={{ flex: 1 }}
                  />
                ) : null}
                <Button
                  label={tLineup('editor.cancel')}
                  variant="secondary"
                  onPress={() => editor.setSelected(null)}
                  style={{ flex: 1 }}
                />
              </View>
            </>
          ) : (
            <>
              {error ? (
                <AppText size={13} style={{ color: colors.destructive }}>
                  {error}
                </AppText>
              ) : null}
              {editor.dirty ? (
                <View style={styles.actions}>
                  <Button label={t('discard')} variant="secondary" onPress={editor.discard} style={{ flex: 1 }} />
                  <Button label={tLineup('editor.save')} onPress={onSave} loading={saving.isLoading} style={{ flex: 1 }} />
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
});
