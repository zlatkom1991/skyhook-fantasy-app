import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { ChallengeCard, ChallengeDots } from '@/components/challenges/challenge-card';
import { Section } from '@/components/ui';
import { useGetCurrentChallengeQuery } from '@/features/challenges/challengesApi';
import { challengeViews } from '@/shared/features/challenges/views';

/** The round's challenges on the home screen (the site's home card). */
export function HomeChallenges() {
  const t = useTranslations('Challenges');
  const { data: round, refetch } = useGetCurrentChallengeQuery();
  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch]),
  );
  if (!round) return null;

  return (
    <Section title={t('titleMany', { round: round.round })}>
      <View style={{ marginTop: -6, marginBottom: 4 }}>
        <ChallengeDots views={challengeViews(round)} />
      </View>
      <ChallengeCard round={round} />
    </Section>
  );
}
