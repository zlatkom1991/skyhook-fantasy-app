import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useFormatter, useTranslations } from 'use-intl';

import { MiniJoin } from '@/components/mini-leagues/mini-join';
import { LiveTag, MiniMyMatch, MiniTable, PRIMARY, useLegLine, usePlace } from '@/components/mini-leagues/mini-parts';
import { MiniChampions, MiniGuide, MiniPrizes, MiniRecord } from '@/components/mini-leagues/mini-side';
import { PushedScreen } from '@/components/screen';
import { AppText, Section } from '@/components/ui';
import { useGetMiniLeaguesQuery } from '@/features/mini-leagues/miniLeaguesApi';
import type { MiniLeague, MiniLeaguesOverview } from '@/shared/features/mini-leagues/types';
import { colors, radius } from '@/lib/theme';

// While a round is played, the meetings and tables move.
const LIVE_POLL_MS = 30_000;
// How long a done line stays on top.
const NOTICE_MS = 4_000;

const bold = (chunks: ReactNode) => (
  <AppText weight="bold" size={13} style={{ color: PRIMARY }}>
    {chunks}
  </AppText>
);

/**
 * Mini leagues (the site's hub): where you stand, the mini leagues you
 * play (your meeting this round and the table), getting in line (or play
 * again), your record, the prizes and the latest champions.
 */
export default function MiniLeaguesScreen() {
  const t = useTranslations('MiniLeagues');
  const [live, setLive] = useState(false);
  const [help, setHelp] = useState(false);
  const { data, isLoading, isFetching, refetch } = useGetMiniLeaguesQuery(undefined, {
    pollingInterval: live ? LIVE_POLL_MS : 0,
    skipPollingIfUnfocused: true,
  });
  const isLive = Boolean(data?.leagues.some((league) => league.round_status === 'locked'));
  if (isLive !== live) setLive(isLive);

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch]),
  );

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
        <Hero data={data} onHelp={() => setHelp(true)} />
        {data.leagues.length === 0 ? (
          <NoLeagueYet data={data} />
        ) : (
          data.leagues.map((league) => <LeagueCard key={league.id} league={league} />)
        )}
        <MiniJoin data={data} say={say} />
        {/* The last one finished: its final table to look back on. */}
        {data.last ? <LeagueCard league={data.last} /> : null}
        {data.record.played > 0 ? <MiniRecord won={data.record.won} played={data.record.played} /> : null}
        <MiniPrizes prizes={data.prizes} />
        <MiniChampions champions={data.champions} />
      </PushedScreen>

      {notice ? (
        <View pointerEvents="none" style={styles.notice}>
          <Ionicons name="checkmark-circle" size={18} color={colors.scoreHigh} />
          <AppText weight="semibold" size={13} style={{ flex: 1 }}>
            {notice}
          </AppText>
        </View>
      ) : null}
      {help ? <MiniGuide onClose={() => setHelp(false)} /> : null}
    </View>
  );
}

/**
 * The top: the round and what mini leagues are, then where you stand in
 * pills (your mini league and place, or your spot in line), what the
 * winner gets, and how it works.
 */
function Hero({ data, onHelp }: { data: MiniLeaguesOverview; onHelp: () => void }) {
  const t = useTranslations('MiniLeagues');
  const format = useFormatter();
  const number = (value: number) => format.number(value, { maximumFractionDigits: 0 });
  const legLine = useLegLine();
  const place = usePlace();
  const season = data.season;
  const league = data.leagues[0] ?? null;
  const row = league?.table.find((one) => one.seat === league.my_seat);
  const waiting = data.entries.some((entry) => entry.status === 'waiting');
  const draw = season?.next_draw ?? null;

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
        {season?.round ? t('eyebrowRound', { round: season.round }) : t('eyebrow')}
      </AppText>
      <AppText size={14} tone="muted" style={{ textAlign: 'center', lineHeight: 20 }}>
        {t('intro')}
      </AppText>
      <View style={styles.pills}>
        {league ? (
          <>
            {pill(
              <>
                {league.round_status === 'locked' ? <View style={styles.liveDot} /> : null}
                {text(
                  <>
                    {bold(t('number', { number: number(league.id) }))} · {legLine(league)}
                  </>,
                )}
              </>,
              'league',
            )}
            {row ? pill(text(t.rich('hero.place', { place: place(row.rank), points: row.points, b: bold })), 'place') : null}
          </>
        ) : waiting && draw ? (
          pill(text(t.rich('hero.inLine', { round: draw.after, b: bold })), 'line')
        ) : draw ? (
          pill(text(t.rich('hero.waiting', { count: data.waiting, n: number(data.waiting), b: bold })), 'waiting')
        ) : null}
        {pill(text(t.rich('hero.winner', { swish: number(data.prizes[0]?.swish ?? 0), b: bold })), 'winner')}
        <Pressable accessibilityRole="button" onPress={onHelp} hitSlop={6} style={[styles.pill, styles.help]}>
          <Ionicons name="information-circle-outline" size={16} color={PRIMARY} />
          <AppText weight="semibold" size={13} style={{ color: PRIMARY }}>
            {t('guide.button')}
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}

/** Not playing one yet: in line for the draw, or how it goes. */
function NoLeagueYet({ data }: { data: MiniLeaguesOverview }) {
  const t = useTranslations('MiniLeagues.empty');
  const format = useFormatter();
  const waiting = data.entries.some((entry) => entry.status === 'waiting');
  const draw = data.season?.next_draw;

  return (
    <Section title={waiting ? t('waitingTitle') : t('title')}>
      <AppText size={14} tone="muted" style={{ lineHeight: 20 }}>
        {waiting && draw
          ? t('waitingText', {
              round: draw.after,
              starts: draw.starts,
              count: data.waiting,
              n: format.number(data.waiting, { maximumFractionDigits: 0 }),
            })
          : t('text')}
      </AppText>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {(['managers', 'rounds', 'points'] as const).map((key) => (
          <View key={key} style={styles.fact}>
            <AppText weight="bold" size={18}>
              {t(`facts.${key}.value`)}
            </AppText>
            <AppText size={11} tone="muted" style={{ textAlign: 'center' }}>
              {t(`facts.${key}.label`)}
            </AppText>
          </View>
        ))}
      </View>
    </Section>
  );
}

/** A mini league on the hub: its number and where it stands, your meeting, the table; a tap opens it. */
function LeagueCard({ league }: { league: MiniLeague }) {
  const t = useTranslations('MiniLeagues');
  const format = useFormatter();
  const legLine = useLegLine();
  const open = () => router.push({ pathname: '/mini-leagues/[id]', params: { id: league.id } });

  return (
    <Section>
      <Pressable accessibilityRole="link" onPress={open} style={styles.cardHead}>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <AppText weight="semibold" size={17}>
              {t('number', { number: format.number(league.id, { maximumFractionDigits: 0 }) })}
            </AppText>
            {league.round_status === 'locked' ? <LiveTag /> : null}
          </View>
          <AppText size={13} tone="muted">
            {legLine(league)}
          </AppText>
        </View>
        <AppText weight="semibold" size={13} tone="muted">
          {t('open')}
        </AppText>
        <Ionicons name="chevron-forward" size={15} color={colors.faint} />
      </Pressable>
      <MiniMyMatch league={league} />
      <MiniTable league={league} />
    </Section>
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
  help: { backgroundColor: 'transparent', borderWidth: 0 },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#ef4444' },
  fact: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 4 },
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
