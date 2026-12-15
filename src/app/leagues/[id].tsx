import { Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, Share, StyleSheet, View } from 'react-native';
import { useFormatter, useTranslations } from 'use-intl';

import { Swish } from '@/components/challenges/challenge-card';
import { Fact } from '@/components/duels/duel-new';
import { H2hSections } from '@/components/leagues/league-h2h';
import { flag } from '@/components/leagues/league-parts';
import { LeagueStandingsSection } from '@/components/leagues/league-standings';
import { PushedScreen } from '@/components/screen';
import { AppText, Section } from '@/components/ui';
import { useGetLeagueH2hQuery, useGetLeagueQuery } from '@/features/leagues/leaguesApi';
import type { H2hLeague, LeagueStandings } from '@/shared/features/leagues/types';
import { SITE_URL } from '@/lib/config';
import { colors, radius } from '@/lib/theme';

// While a round is on, its points move the table.
const LIVE_POLL_MS = 30_000;
// A search goes out once typing pauses.
const SEARCH_MS = 300;

/**
 * A league (the site's page): what it is, a few facts (your place, the
 * leader, the invite code for its creator), then its table: the season
 * total or one round, searchable, with your teams below; or, head to
 * head, the round's pairings and the table by wins.
 */
export default function LeagueScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const leagueId = Number(id);
  const t = useTranslations('League');

  // Null: the season total; otherwise one round.
  const [roundId, setRoundId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), SEARCH_MS);
    return () => clearTimeout(timer);
  }, [search]);
  // A new round or search starts from the first page.
  const [page, setPage] = useState(1);
  const [pagedFor, setPagedFor] = useState(`${roundId}|${query}`);
  if (pagedFor !== `${roundId}|${query}`) {
    setPagedFor(`${roundId}|${query}`);
    setPage(1);
  }

  const [live, setLive] = useState(false);
  const polling = { pollingInterval: live ? LIVE_POLL_MS : 0, skipPollingIfUnfocused: true };
  const response = useGetLeagueQuery(
    { leagueId, roundId: roundId ?? undefined, search: query || undefined, page },
    polling,
  );
  // The season's first view: the facts stay put while the table switches.
  const season = useGetLeagueQuery({ leagueId, page: 1 }, polling);
  const data = response.data ?? season.data;
  const league = data?.league;
  const headToHead = league?.format === 'h2h' || (league?.format === 'draft' && league.settings?.scoring === 'h2h');
  const [h2hRound, setH2hRound] = useState<number | undefined>(undefined);
  const h2h = useGetLeagueH2hQuery({ leagueId, roundId: h2hRound }, { ...polling, skip: !headToHead });

  const isLive = Boolean(data?.live_round) || h2h.data?.round?.status === 'locked';
  if (isLive !== live) setLive(isLive);

  const refetchAll = useCallback(() => {
    response.refetch();
    season.refetch();
    if (headToHead) h2h.refetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [response.refetch, season.refetch, h2h.refetch, headToHead]);
  useFocusEffect(refetchAll);

  if (!data || !league) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: '' }} />
        {response.isError && season.isError ? (
          <AppText tone="muted">{t('notFound')}</AppText>
        ) : (
          <ActivityIndicator color={colors.muted} />
        )}
      </View>
    );
  }

  const name = league.is_vip ? t('vipName') : league.name;

  return (
    <>
      <Stack.Screen options={{ title: name }} />
      <PushedScreen refreshing={response.isFetching && !response.isLoading} onRefresh={refetchAll}>
        <LeagueTop data={season.data ?? data} h2h={headToHead ? (h2h.data ?? null) : undefined} />
        {headToHead ? (
          h2h.data ? (
            <H2hSections data={h2h.data} onRound={setH2hRound} />
          ) : (
            <ActivityIndicator color={colors.muted} />
          )
        ) : (
          <LeagueStandingsSection data={data} table={{ roundId, setRoundId, search, setSearch, setPage }} />
        )}
      </PushedScreen>
    </>
  );
}

/**
 * The league's top: what kind it is and who runs it, its name and what
 * it is, then its facts (teams, your place, the leader, the last round's
 * average or your record), a VIP league's round prizes and, for its
 * creator, the invite code to share.
 */
function LeagueTop({ data, h2h }: { data: LeagueStandings; h2h: H2hLeague | null | undefined }) {
  const t = useTranslations('League');
  const tHero = useTranslations('League.hero');
  const tFacts = useTranslations('League.facts');
  const format = useFormatter();
  const number = (value: number) => format.number(value, { maximumFractionDigits: 0 });
  const { league } = data;
  const main = league.is_global || league.is_vip || Boolean(league.country);

  const kind = league.is_vip
    ? tHero('kind.vip')
    : league.is_global
      ? tHero('kind.global')
      : league.country
        ? tHero('kind.country', { country: league.country.name })
        : tHero(`kind.${league.visibility}`);
  const about =
    league.description ??
    (league.is_vip
      ? tHero('about.vip')
      : h2h !== undefined
        ? tHero('about.h2h')
        : tHero(league.format === 'draft' ? 'about.draft' : 'about.season'));

  const teams = main
    ? number(league.teams_count)
    : tFacts('ofMax', { teams: number(league.teams_count), max: number(league.max_teams) });

  let facts: ReactNode;
  if (h2h !== undefined) {
    const mine = h2h?.standings.find((row) => row.team.mine) ?? null;
    const leader = h2h?.standings[0] ?? null;
    facts = (
      <>
        <Fact label={tFacts('teams')}>{teams}</Fact>
        <Fact label={tFacts('yourPlace')}>{mine ? `#${number(mine.rank)}` : '—'}</Fact>
        <Fact label={tFacts('record')}>{mine ? `${mine.wins}-${mine.draws}-${mine.losses}` : '—'}</Fact>
        <Fact label={tFacts('points')}>{mine ? number(mine.points) : '—'}</Fact>
        <Fact label={tFacts('leader')}>{leader?.team.name ?? '—'}</Fact>
        <Fact label={tFacts('toLeader')}>
          {!mine || !leader
            ? '—'
            : mine.team.id === leader.team.id
              ? tFacts('youLead')
              : tFacts('pointsBehind', { points: number(leader.points - mine.points) })}
        </Fact>
      </>
    );
  } else {
    const mine = [...data.my_standings].sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity))[0];
    const leader = data.standings[0];
    const lastRound = data.form_rounds?.at(-1);
    facts = (
      <>
        <Fact label={tFacts('teams')}>{teams}</Fact>
        <Fact label={tFacts('yourPlace')}>{mine?.rank != null ? `#${number(mine.rank)}` : '—'}</Fact>
        <Fact label={tFacts('toLeader')}>
          {!mine || !leader ? '—' : mine.team.id === leader.team.id ? tFacts('youLead') : number(leader.points - mine.points)}
        </Fact>
        <Fact label={tFacts('leader')}>{leader ? leader.team.name : '—'}</Fact>
        <Fact label={lastRound ? tFacts('roundAverage', { number: lastRound.round_number }) : tFacts('average')}>
          {lastRound ? lastRound.average.toFixed(1) : '—'}
        </Fact>
        <Fact label={tFacts('leaderPoints')}>{leader ? number(leader.points) : '—'}</Fact>
      </>
    );
  }

  const share = () => {
    if (!league.invite_code) return;
    Share.share({
      message: `${tFacts('shareText', { league: league.name, code: league.invite_code })} ${SITE_URL}`,
    }).catch(() => {});
  };
  const prizes = league.is_vip && league.vip_rewards ? Object.entries(league.vip_rewards) : [];

  return (
    <>
      <View style={styles.top}>
        <AppText
          weight="semibold"
          size={11}
          style={[styles.eyebrow, league.is_vip && { color: colors.vip }]}
          numberOfLines={1}>
          {league.country ? `${flag(league.country.iso_code)} ` : ''}
          {kind}
          {league.owner ? ` · ${t('owner', { username: league.owner })}` : ''}
        </AppText>
        <AppText size={14} tone="muted" style={{ textAlign: 'center', lineHeight: 20 }}>
          {about}
        </AppText>
        <View style={styles.pill}>
          <AppText size={13} weight="semibold">
            {tHero(`format.${league.format}`)}
          </AppText>
        </View>
      </View>

      <Section title={tFacts('title')} meta={tFacts(`kind.${league.format === 'h2h' ? 'h2h' : league.format === 'draft' ? 'draft' : 'season'}`)}>
        <View style={styles.facts}>{facts}</View>
        {prizes.length > 0 ? (
          <View style={styles.prizes}>
            <AppText size={12} tone="muted">
              {t('vipRewards')}
            </AppText>
            {prizes.map(([place, swish]) => (
              <View key={place} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <AppText weight="bold" size={12}>
                  {t('vipPlace', { place })}
                </AppText>
                <Swish amount={swish} size={12} />
              </View>
            ))}
          </View>
        ) : null}
        {league.invite_code ? (
          <View style={styles.invite}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <AppText size={11} tone="faint">
                {tFacts('invite')}
              </AppText>
              <AppText weight="bold" size={16} selectable style={{ color: colors.vip, letterSpacing: 1.5 }}>
                {league.invite_code}
              </AppText>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={share}
              style={({ pressed }) => [styles.share, pressed && { opacity: 0.7 }]}>
              <AppText weight="semibold" size={13} style={{ color: colors.vip }}>
                {tFacts('share')}
              </AppText>
            </Pressable>
          </View>
        ) : null}
      </Section>
    </>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  top: { alignItems: 'center', gap: 10, paddingVertical: 4 },
  eyebrow: { color: 'rgba(248,229,168,0.7)', letterSpacing: 2, textTransform: 'uppercase' },
  pill: {
    height: 30,
    paddingHorizontal: 12,
    borderRadius: 15,
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  prizes: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  invite: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(184,137,31,0.45)',
  },
  share: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: 'rgba(243,215,122,0.4)',
    justifyContent: 'center',
  },
});
