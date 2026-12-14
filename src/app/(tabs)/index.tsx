import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { HomeChallenges } from '@/components/challenges/home-challenges';
import { Competitions } from '@/components/competitions';
import { PushCard } from '@/components/push-card';
import { Wallet } from '@/components/currency';
import { NotificationBell } from '@/components/notifications/bell';
import { Screen } from '@/components/screen';
import { AppText, Section } from '@/components/ui';
import { useGetMeQuery } from '@/features/auth/authApi';
import { useGetMyTeamsQuery } from '@/features/teams/teamsApi';
import type { FantasyTeam } from '@/features/teams/types';
import { colors, radius } from '@/lib/theme';

export default function HomeScreen() {
  const t = useTranslations('App.home');
  const me = useGetMeQuery();
  const teams = useGetMyTeamsQuery();
  const user = me.data;
  const round = teams.data?.find((team) => team.season.current_round)?.season.current_round;

  return (
    <Screen
      refreshing={teams.isFetching && !teams.isLoading}
      onRefresh={() => {
        me.refetch();
        teams.refetch();
      }}>
      <View style={styles.top}>
        <View style={styles.brand}>
          <Image source={require('@/assets/images/nav-logo.svg')} style={styles.logo} contentFit="contain" />
          <AppText weight="bold" size={22} numberOfLines={1} style={{ flex: 1 }}>
            {t('greeting', { name: user?.username ?? '' })}
          </AppText>
          <NotificationBell />
        </View>
        {user ? <Wallet swish={user.wallet.swish} rings={user.wallet.rings} /> : null}
      </View>

      <PushCard />

      <Section title={t('teams')} meta={round ? t('round', { number: round.round_number }) : undefined}>
        {teams.data && teams.data.length === 0 ? (
          <AppText tone="muted">{t('noTeams')}</AppText>
        ) : (
          <View style={styles.list}>
            {(teams.data ?? []).map((team, index) => (
              <TeamRow key={team.id} team={team} striped={index % 2 === 1} />
            ))}
          </View>
        )}
      </Section>

      <HomeChallenges />
      <Competitions />
    </Screen>
  );
}

function TeamRow({ team, striped }: { team: FantasyTeam; striped: boolean }) {
  const t = useTranslations('App.home');
  const tFormat = useTranslations('Profile.teams.formats');
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/team/[id]', params: { id: team.id } })}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: striped ? colors.rowAlt : colors.row },
        pressed && { opacity: 0.7 },
      ]}>
      <View style={[styles.jersey, { backgroundColor: team.jersey.primary_color }]}>
        <View style={[styles.jerseyStripe, { backgroundColor: team.jersey.secondary_color ?? team.jersey.primary_color }]} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <AppText weight="semibold" numberOfLines={1}>
          {team.name}
        </AppText>
        <AppText tone="muted" size={13}>
          {tFormat(team.format)}
        </AppText>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <AppText weight="bold" size={16}>
          {t('points', { points: team.current_round_points ?? 0 })}
        </AppText>
        <AppText tone="muted" size={12}>
          {t('season')} {team.season_points ?? 0}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  top: { gap: 14, marginTop: 4 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: { width: 28, height: 34 },
  list: { borderRadius: radius.md, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 12 },
  jersey: { width: 30, height: 34, borderRadius: 7, overflow: 'hidden', alignItems: 'center' },
  jerseyStripe: { width: 6, height: '100%' },
});
