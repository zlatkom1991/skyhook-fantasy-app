import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useFormatter, useTranslations } from 'use-intl';

import { LeagueMark } from '@/components/leagues/league-parts';
import { PushedScreen } from '@/components/screen';
import { AppText, Section } from '@/components/ui';
import { useGetTeamQuery } from '@/features/teams/teamsApi';
import type { TeamLeague } from '@/shared/features/teams/types';
import { useOpenSite } from '@/lib/site';
import { colors, radius } from '@/lib/theme';

/**
 * A team's leagues (the site's team overview): the main ones (global,
 * country, VIP), then its own, each with the team's place, the teams in
 * it and how the place moved. Joining or making one is on the site.
 */
export default function TeamLeaguesScreen() {
  const { team: id } = useLocalSearchParams<{ team: string }>();
  const teamId = Number(id);
  const t = useTranslations('Team.overview');
  const tTeam = useTranslations('Team');
  const tApp = useTranslations('App.leagues');
  const openSite = useOpenSite();
  const { data: team, isLoading, isFetching, refetch } = useGetTeamQuery(teamId);

  const leagues = team?.leagues ?? [];
  const isMain = (league: TeamLeague) => league.is_global || Boolean(league.is_vip) || Boolean(league.country);
  const order = (league: TeamLeague) => (league.is_vip ? 2 : league.is_global ? 1 : 0);
  const main = leagues.filter(isMain).sort((a, b) => order(b) - order(a));
  const mine = leagues.filter((league) => !isMain(league));

  return (
    <>
      <Stack.Screen options={{ title: tApp('title') }} />
      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.muted} />
        </View>
      ) : (
        <PushedScreen refreshing={isFetching && !isLoading} onRefresh={refetch}>
          <Section title={tTeam('mainLeagues')} meta={t('mainMeta')}>
            {main.length === 0 ? (
              <AppText tone="muted">{tTeam('noMainLeagues')}</AppText>
            ) : (
              <LeagueRows leagues={main} teamId={teamId} />
            )}
          </Section>
          <Section title={t('yourLeagues')} meta={t('leaguesCount', { count: mine.length })}>
            {mine.length > 0 ? <LeagueRows leagues={mine} teamId={teamId} /> : null}
            <Pressable
              accessibilityRole="link"
              onPress={() => openSite(`/team/${teamId}`)}
              style={({ pressed }) => [styles.site, pressed && { opacity: 0.7 }]}>
              <AppText weight="semibold" size={13} style={{ flex: 1 }}>
                {tApp('joinOrCreate')}
              </AppText>
              <Ionicons name="open-outline" size={15} color="rgba(255,255,255,0.45)" />
            </Pressable>
          </Section>
        </PushedScreen>
      )}
    </>
  );
}

/** The leagues as rows: place, teams and how the place moved; each opens its table. */
function LeagueRows({ leagues, teamId }: { leagues: TeamLeague[]; teamId: number }) {
  const t = useTranslations('Team.overview');
  const tRow = useTranslations('Team.leagueRow');
  const tFormat = useTranslations('Team.joinLeagueDialog.formatShort');
  const format = useFormatter();
  const number = (value: number) => format.number(value, { maximumFractionDigits: 0 });

  return (
    <View style={styles.list}>
      {leagues.map((league, index) => {
        const details = [
          (league.format === 'season' || league.format === 'h2h') && tFormat(league.format),
          league.is_vip
            ? tRow('vip')
            : league.country
              ? tRow('country')
              : !league.is_global && tRow(league.visibility),
          league.teams_count != null && t('teamsCount', { count: league.teams_count }),
        ].filter(Boolean);
        const moved = league.rank != null && league.previous_rank != null ? league.previous_rank - league.rank : null;
        return (
          <Pressable
            key={league.id}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/leagues/[id]', params: { id: league.id, team: teamId } })}
            style={({ pressed }) => [
              styles.row,
              { backgroundColor: index % 2 ? colors.rowAlt : colors.row },
              pressed && { opacity: 0.7 },
            ]}>
            <LeagueMark league={league} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <AppText weight="bold" size={14} numberOfLines={1}>
                {league.is_vip ? tRow('vipName') : league.name}
              </AppText>
              <AppText size={12} tone="muted" numberOfLines={1}>
                {details.join(' · ')}
              </AppText>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <AppText weight="bold" size={15} style={{ fontVariant: ['tabular-nums'] }}>
                {league.rank != null ? `#${number(league.rank)}` : '—'}
              </AppText>
              <AppText
                size={11}
                style={{
                  fontVariant: ['tabular-nums'],
                  color:
                    moved === null || moved === 0 ? colors.faint : moved > 0 ? colors.scoreHigh : colors.scoreLow,
                }}>
                {moved === null ? '—' : moved > 0 ? `▲ ${number(moved)}` : moved < 0 ? `▼ ${number(-moved)}` : '='}
              </AppText>
            </View>
            <Ionicons name="chevron-forward" size={15} color="rgba(255,255,255,0.35)" />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  list: { borderRadius: radius.md, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 11 },
  site: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
});
