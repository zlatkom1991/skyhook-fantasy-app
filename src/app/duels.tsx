import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useFormatter, useTranslations } from 'use-intl';

import { useTimeLeft } from '@/components/challenges/challenge-card';
import { DuelCard } from '@/components/duels/duel-card';
import { NewDuelCard, type NewDuelWay } from '@/components/duels/duel-new';
import { DivisionBadge, GOLD } from '@/components/duels/duel-parts';
import { DuelBoard, DuelDivisions, DuelSeason } from '@/components/duels/duel-sections';
import { DuelsExplainer, DuelTeamSheet } from '@/components/duels/duel-sheets';
import { AppText, Section } from '@/components/ui';
import { useGetMeQuery } from '@/features/auth/authApi';
import {
  duelErrorCode,
  useCancelDuelMutation,
  useGetDuelsQuery,
  useOpenDuelMutation,
  useQuickDuelMutation,
  useSeenDuelsIntroMutation,
  useTakeDuelMutation,
} from '@/features/duels/duelsApi';
import type { DuelManager, DuelsOverview, DuelStake, MyDuel } from '@/shared/features/duels/types';
import { colors, radius } from '@/lib/theme';

// While the round is played, its scores move.
const LIVE_POLL_MS = 30_000;
// After the lock time, a moment for the server's lock (a minute job).
const AFTER_LOCK_MS = 5_000;
// How long a done line stays on top.
const NOTICE_MS = 4_000;
// A sheet closing before the next one opens (two at once don't on iOS).
const SHEET_GAP_MS = 400;

// What the team sheet is open for.
type Entry = { kind: 'quick' | 'open' } | { kind: 'take'; duel: DuelsOverview['board'][number] };

const CODES = ['closed', 'limit', 'team', 'stake', 'taken', 'own', 'already', 'insufficient_funds'];

/**
 * Duels (the site's page): the round and your division, your season,
 * this round's duels, starting a new one (matched, or on the board), the
 * open board and the divisions; how duels work behind the (i). Entering
 * asks which Classic team plays.
 */
export default function DuelsScreen() {
  const t = useTranslations('Duels');
  const { data: user } = useGetMeQuery();
  const [live, setLive] = useState(false);
  const { data, isLoading, isFetching, refetch } = useGetDuelsQuery(undefined, {
    pollingInterval: live ? LIVE_POLL_MS : 0,
    skipPollingIfUnfocused: true,
  });
  const round = data?.round ?? null;
  const [stake, setStake] = useState<DuelStake>(50);
  const [way, setWay] = useState<NewDuelWay>('quick');
  const [entry, setEntry] = useState<Entry | null>(null);
  const [help, setHelp] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [quick, quickState] = useQuickDuelMutation();
  const [open, openState] = useOpenDuelMutation();
  const [take, takeState] = useTakeDuelMutation();
  const [cancel, cancelState] = useCancelDuelMutation();
  const [seenIntro] = useSeenDuelsIntroMutation();
  const busy = quickState.isLoading || openState.isLoading || takeState.isLoading || cancelState.isLoading;

  const isLive = round?.status === 'locked';
  if (isLive !== live) setLive(isLive);

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch]),
  );

  // At the lock it asks again, so the screen turns to the locked round (and the rivals) by itself.
  const locksAt = round?.status === 'upcoming' ? round.locks_at : null;
  useEffect(() => {
    if (locksAt === null) return;
    const wait = new Date(locksAt).getTime() - Date.now() + AFTER_LOCK_MS;
    if (wait > 2 ** 31 - 1) return;
    const timer = setTimeout(refetch, Math.max(0, wait));
    return () => clearTimeout(timer);
  }, [locksAt, refetch]);

  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const say = (text: string) => {
    setNotice(text);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(null), NOTICE_MS);
  };
  useEffect(() => () => {
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
  }, []);

  if (isLoading || !data) {
    return (
      <View style={styles.loading}>
        <Stack.Screen options={{ title: t('title') }} />
        <ActivityIndicator color={colors.muted} />
      </View>
    );
  }

  const me: DuelManager = {
    username: user?.username ?? null,
    avatar_url: user?.avatar_url ?? null,
    avatar_frame: null,
    vip: Boolean(user?.vip),
    country: null,
    badges: [],
    division: data.me?.division ?? 'bronze',
    points: data.me?.points ?? 0,
  };
  const stakeLabel = (amount: number) => (amount > 0 ? t('pick.stake', { stake: amount }) : t('pick.noStake'));

  const fail = (error: unknown) => {
    const code = duelErrorCode(error);
    Alert.alert(t(`errors.${code && CODES.includes(code) ? code : 'generic'}`));
  };

  const enter = async (teamId: number) => {
    if (!entry) return;
    try {
      if (entry.kind === 'take') {
        await take({ duelId: entry.duel.id, teamId }).unwrap();
        say(t('done.taken', { manager: entry.duel.manager.username ?? '' }));
      } else if (entry.kind === 'open') {
        await open({ teamId, stake }).unwrap();
        say(t('done.open'));
      } else {
        const page = await quick({ teamId, stake }).unwrap();
        const latest = page.duels.at(-1);
        say(
          latest?.opponent
            ? t('done.matched', { manager: latest.opponent.manager.username ?? '' })
            : t('done.queued'),
        );
      }
      setEntry(null);
    } catch (error) {
      fail(error);
    }
  };

  const withdraw = async (duel: MyDuel) => {
    try {
      await cancel({ duelId: duel.id }).unwrap();
      say(t('done.withdrawn'));
    } catch (error) {
      fail(error);
    }
  };

  // A first visit: the explainer opens by itself, once per account.
  const welcome = data.intro;
  const closeHelp = () => {
    setHelp(false);
    if (welcome) seenIntro();
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={{ title: t('title') }} />
      <ScrollView
        contentContainerStyle={styles.content}
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={
          <RefreshControl refreshing={isFetching && !isLoading} onRefresh={() => void refetch()} tintColor={colors.muted} />
        }>
        <Hero data={data} onHelp={() => setHelp(true)} />

        {data.me ? <DuelSeason me={data.me} onHelp={() => setHelp(true)} /> : null}

        {round ? (
          <Section title={t('round.title', { round: round.round_number })}>
            {data.duels.length === 0 ? (
              <AppText size={14} tone="muted">
                {t('round.none')} {round.open ? t('round.rivalSoon') : ''}
              </AppText>
            ) : (
              <View style={{ gap: 14 }}>
                {data.duels.map((duel) => (
                  <DuelCard key={duel.id} duel={duel} me={me} round={round} onWithdraw={withdraw} busy={busy} />
                ))}
              </View>
            )}
            {data.limit ? (
              <AppText size={12} tone="faint">
                {t('round.used', { used: data.limit.used, max: data.limit.max })}
              </AppText>
            ) : null}
          </Section>
        ) : null}

        {round ? (
          <NewDuelCard
            data={data}
            stake={stake}
            onStake={setStake}
            way={way}
            onWay={setWay}
            onGo={() => setEntry({ kind: way })}
          />
        ) : null}

        {round ? <DuelBoard data={data} onTake={(duel) => setEntry({ kind: 'take', duel })} /> : null}
        <DuelDivisions data={data} />
      </ScrollView>

      {notice ? (
        <View pointerEvents="none" style={styles.notice}>
          <Ionicons name="checkmark-circle" size={18} color={colors.scoreHigh} />
          <AppText weight="semibold" size={13} style={{ flex: 1 }}>
            {notice}
          </AppText>
        </View>
      ) : null}

      {(help || welcome) && !entry ? (
        <DuelsExplainer
          first={welcome}
          division={data.me?.division}
          onClose={closeHelp}
          onFind={
            round?.open
              ? () => {
                  closeHelp();
                  setTimeout(() => setEntry({ kind: 'quick' }), SHEET_GAP_MS);
                }
              : undefined
          }
        />
      ) : null}

      {entry ? (
        <DuelTeamSheet
          teams={data.teams}
          busy={busy}
          label={
            entry.kind === 'take'
              ? t('pick.take', { manager: entry.duel.manager.username ?? '', stake: stakeLabel(entry.duel.stake) })
              : t(`pick.${entry.kind}`, { stake: stakeLabel(stake) })
          }
          onConfirm={enter}
          onClose={() => setEntry(null)}
        />
      ) : null}
    </View>
  );
}

/**
 * The top: the round and what duels are, then your division and its
 * points, the duels used this round, the time to the lock (or Live), and
 * how duels work.
 */
function Hero({ data, onHelp }: { data: DuelsOverview; onHelp: () => void }) {
  const t = useTranslations('Duels');
  const format = useFormatter();
  const number = (value: number) => format.number(value, { maximumFractionDigits: 0 });
  const { round, me, limit } = data;
  const left = useTimeLeft(round?.status === 'upcoming' ? round.locks_at : null);
  const next = me?.next ?? null;

  return (
    <View style={styles.hero}>
      <AppText weight="semibold" size={11} style={styles.eyebrow}>
        {round ? t('eyebrow', { round: round.round_number }) : t('eyebrowNoRound')}
      </AppText>
      <AppText size={14} tone="muted" style={{ textAlign: 'center', lineHeight: 20 }}>
        {round ? t('lead') : t('noRound')}
      </AppText>
      {me && round && limit ? (
        <View style={styles.pills}>
          <View style={styles.pill}>
            <DivisionBadge division={me.division} size={20} />
            <AppText weight="bold" size={13}>
              {t(`divisions.${me.division}`)}
            </AppText>
            <AppText size={13} tone="muted">
              {next
                ? t('pills.points', { points: number(me.points), next: number(next.points) })
                : t('pills.pointsTop', { points: number(me.points) })}
            </AppText>
          </View>
          <View style={styles.pill}>
            <AppText size={13} tone="muted">
              {t.rich('pills.used', {
                used: limit.used,
                max: limit.max,
                b: (chunks) => (
                  <AppText weight="bold" size={13}>
                    {chunks}
                  </AppText>
                ),
              })}
            </AppText>
          </View>
          <View style={styles.pill}>
            {round.status === 'upcoming' ? (
              <AppText size={13} tone="muted">
                {t('pills.locksIn')}{' '}
                <AppText weight="bold" size={13} style={{ color: GOLD, fontVariant: ['tabular-nums'] }}>
                  {left ?? ''}
                </AppText>
              </AppText>
            ) : round.status === 'locked' ? (
              <>
                <View style={styles.liveDot} />
                <AppText weight="semibold" size={13}>
                  {t('pills.live')}
                </AppText>
              </>
            ) : (
              <AppText size={13} tone="muted">
                {t('pills.finished')}
              </AppText>
            )}
          </View>
          <Pressable accessibilityRole="button" onPress={onHelp} style={[styles.pill, styles.help]} hitSlop={6}>
            <Ionicons name="information-circle-outline" size={16} color={GOLD} />
            <AppText weight="semibold" size={13} style={{ color: GOLD }}>
              {t('explainer.eyebrow')}
            </AppText>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16, gap: 16, paddingBottom: 40 },
  hero: { alignItems: 'center', gap: 10, paddingVertical: 6 },
  eyebrow: { color: 'rgba(248,229,168,0.7)', letterSpacing: 2, textTransform: 'uppercase' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  help: { backgroundColor: 'transparent', borderWidth: 0 },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#ef4444' },
  notice: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 28,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
});
