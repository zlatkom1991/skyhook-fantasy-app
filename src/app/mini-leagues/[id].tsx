import { Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useFormatter, useTranslations } from 'use-intl';

import { LiveTag, MiniMyMatch, MiniTable, useLegLine } from '@/components/mini-leagues/mini-parts';
import { MiniPrizes, MiniSchedule } from '@/components/mini-leagues/mini-side';
import { PushedScreen } from '@/components/screen';
import { AppText, Section } from '@/components/ui';
import { useGetMiniLeagueQuery } from '@/features/mini-leagues/miniLeaguesApi';
import { colors } from '@/lib/theme';

// While a round is played, the meetings and the table move.
const LIVE_POLL_MS = 30_000;

/**
 * One mini league (the site's page): where it stands, your meeting now,
 * the table (live while a round is played), all six legs, the prizes.
 */
export default function MiniLeagueScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTranslations('MiniLeagues');
  const format = useFormatter();
  const legLine = useLegLine();
  const [live, setLive] = useState(false);
  const { data: league, isLoading, isFetching, isError, refetch } = useGetMiniLeagueQuery(Number(id), {
    pollingInterval: live ? LIVE_POLL_MS : 0,
    skipPollingIfUnfocused: true,
  });
  const isLive = league?.round_status === 'locked';
  if (isLive !== live) setLive(isLive);

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch]),
  );

  if (!league) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: t('eyebrowLeague') }} />
        {isError && !isLoading ? (
          <AppText tone="muted">{t('notFound')}</AppText>
        ) : (
          <ActivityIndicator color={colors.muted} />
        )}
      </View>
    );
  }

  const champion = league.members.find((member) => member.seat === league.champion_seat);

  return (
    <>
      <Stack.Screen options={{ title: t('number', { number: format.number(league.id, { maximumFractionDigits: 0 }) }) }} />
      <PushedScreen refreshing={isFetching && !isLoading} onRefresh={() => void refetch()}>
        <View style={styles.top}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <AppText weight="semibold" size={11} style={styles.eyebrow}>
              {t('eyebrowFrom', { round: league.first_round })}
            </AppText>
            {isLive ? <LiveTag /> : null}
          </View>
          <AppText size={14} tone="muted" style={{ textAlign: 'center', lineHeight: 20 }}>
            {league.status === 'finished'
              ? t('introOver', { champion: champion?.team?.name ?? champion?.manager?.username ?? '?' })
              : t('introLive', { line: legLine(league) })}
          </AppText>
        </View>

        <Section title={t('table.title')} meta={legLine(league)}>
          <MiniMyMatch league={league} />
          <MiniTable league={league} full />
        </Section>
        <MiniSchedule league={league} />
        <MiniPrizes prizes={league.prizes} />
      </PushedScreen>
    </>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  top: { alignItems: 'center', gap: 10, paddingVertical: 4 },
  eyebrow: { color: 'rgba(248,229,168,0.7)', letterSpacing: 2, textTransform: 'uppercase' },
});
