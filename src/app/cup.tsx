import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useFormatter, useTranslations } from 'use-intl';

import { useTimeLeft } from '@/components/challenges/challenge-card';
import { CupBracket, CupGuide } from '@/components/cup/cup-guide';
import { CupMine } from '@/components/cup/cup-mine';
import { useStageName } from '@/components/cup/cup-parts';
import { GOLD } from '@/components/duels/duel-parts';
import { PushedScreen } from '@/components/screen';
import { AppText } from '@/components/ui';
import { useGetCupQuery } from '@/features/cup/cupApi';
import type { CupOverview } from '@/shared/features/cup/types';
import { colors, radius } from '@/lib/theme';

// While its round is played, the ties move.
const LIVE_POLL_MS = 30_000;
// After the lock time, a moment for the server's draw (a minute job).
const AFTER_LOCK_MS = 5_000;
// How long a done line stays on top.
const NOTICE_MS = 4_000;

const bold = (chunks: ReactNode) => (
  <AppText weight="bold" size={13} style={{ color: GOLD }}>
    {chunks}
  </AppText>
);

/** The stage a win now reaches (the prizes' "next"), from 128 up. */
function nextStage(page: CupOverview): number | null {
  const cup = page.cup;
  if (!cup || !page.me?.in || page.me.out_round !== null) return null;
  if (cup.status === 'pending') return 128;
  if (cup.status !== 'running') return null;
  const reach = cup.left / 2;
  return reach > 128 ? 128 : Math.max(1, reach);
}

/**
 * The Cup (the site's page): what it is and where it stands, then Your
 * Cup (the team that plays before the draw, your tie and path once it
 * runs), the Cup explained (prizes, its way, its rules) and the last
 * eight.
 */
export default function CupScreen() {
  const t = useTranslations('Cup');
  const [live, setLive] = useState(false);
  const { data, isLoading, isFetching, refetch } = useGetCupQuery(undefined, {
    pollingInterval: live ? LIVE_POLL_MS : 0,
    skipPollingIfUnfocused: true,
  });
  const cup = data?.cup ?? null;
  const isLive = cup?.round_status === 'locked';
  if (isLive !== live) setLive(isLive);

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch]),
  );

  // At the lock it asks again: the draw is made, or the round goes live.
  const locksAt = cup?.round_status === 'upcoming' ? cup.locks_at : null;
  useEffect(() => {
    if (locksAt === null) return;
    const wait = new Date(locksAt).getTime() - Date.now() + AFTER_LOCK_MS;
    if (wait > 2 ** 31 - 1) return;
    const timer = setTimeout(refetch, Math.max(0, wait));
    return () => clearTimeout(timer);
  }, [locksAt, refetch]);

  const [notice, setNotice] = useState<string | null>(null);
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
      <View style={styles.center}>
        <Stack.Screen options={{ title: t('title') }} />
        <ActivityIndicator color={colors.muted} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={{ title: t('title') }} />
      <PushedScreen refreshing={isFetching && !isLoading} onRefresh={() => void refetch()}>
        <Hero data={data} />
        {cup ? (
          <>
            <CupMine data={data} cup={cup} say={say} />
            <CupGuide
              cup={cup}
              rewards={data.rewards}
              next={nextStage(data)}
              note={cup.status === 'pending' && data.me?.in ? t('firstPrize') : undefined}
            />
            <CupBracket data={data} cup={cup} />
          </>
        ) : null}
      </PushedScreen>

      {notice ? (
        <View pointerEvents="none" style={styles.notice}>
          <Ionicons name="checkmark-circle" size={18} color={colors.scoreHigh} />
          <AppText weight="semibold" size={13} style={{ flex: 1 }}>
            {notice}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

/** The top: the season, what the Cup is, and where it stands in pills. */
function Hero({ data }: { data: CupOverview }) {
  const t = useTranslations('Cup');
  const format = useFormatter();
  const number = (value: number) => format.number(value, { maximumFractionDigits: 0 });
  const stage = useStageName();
  const { cup } = data;
  const left = useTimeLeft(cup?.status === 'pending' && cup.open ? cup.locks_at : null);

  const pill = (children: ReactNode, key: string) => (
    <View key={key} style={styles.pill}>
      {children}
    </View>
  );
  const text = (children: ReactNode) => (
    <AppText size={13} tone="muted">
      {children}
    </AppText>
  );

  return (
    <View style={styles.hero}>
      <AppText weight="semibold" size={11} style={styles.eyebrow}>
        {t('eyebrow')}
      </AppText>
      <AppText size={14} tone="muted" style={{ textAlign: 'center', lineHeight: 20 }}>
        {cup ? t('lead', { round: cup.start_round }) : t('none')}
      </AppText>
      {cup ? (
        <View style={styles.pills}>
          {cup.status === 'pending' ? (
            <>
              {pill(text(t.rich('pills.draw', { round: cup.draw_round, b: bold })), 'draw')}
              {pill(text(t.rich('pills.in', { count: cup.entrants, n: number(cup.entrants), b: bold })), 'in')}
              {left
                ? pill(
                    text(
                      <>
                        {t('pills.locksIn')} {bold(left)}
                      </>,
                    ),
                    'locks',
                  )
                : null}
            </>
          ) : cup.status === 'running' ? (
            <>
              {pill(
                text(
                  <>
                    {bold(stage(cup.left, cup.current_round))} · {t('pills.gameRound', { round: cup.game_round ?? 0 })}
                  </>,
                ),
                'stage',
              )}
              {pill(text(t.rich('pills.left', { count: cup.left, n: number(cup.left), b: bold })), 'left')}
              {cup.round_status === 'locked'
                ? pill(
                    <>
                      <View style={styles.liveDot} />
                      <AppText weight="semibold" size={13}>
                        {t('pills.live')}
                      </AppText>
                    </>,
                    'live',
                  )
                : null}
            </>
          ) : (
            pill(
              text(cup.champion?.username ? t('pills.champion', { manager: cup.champion.username }) : t('pills.over')),
              'over',
            )
          )}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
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
