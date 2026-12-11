import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { ChallengeCard, ChallengeDots, Swish } from '@/components/challenges/challenge-card';
import { BottomSheet } from '@/components/sheet';
import { AppText } from '@/components/ui';
import { useGetCurrentChallengeQuery } from '@/features/challenges/challengesApi';
import { challengeTally, challengeViews } from '@/shared/features/challenges/views';

/**
 * The round's challenges in the team screen's header, across from its
 * name (the site's chip): three dots, how many done, the Swish still to
 * be had; a tap opens them in full.
 */
export function ChallengeChip() {
  const t = useTranslations('Challenges');
  const { data: round } = useGetCurrentChallengeQuery();
  const [open, setOpen] = useState(false);
  if (!round?.me?.has_team) return null;
  const views = challengeViews(round);
  const tally = challengeTally(views);

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('chipLabel', { round: round.round, done: tally.done, of: tally.total })}
        onPress={() => setOpen(true)}
        hitSlop={6}
        style={styles.chip}>
        <ChallengeDots views={views} />
        {tally.open > 0 ? <Swish amount={tally.open} plus size={12} /> : null}
      </Pressable>
      <BottomSheet visible={open} onClose={() => setOpen(false)}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <AppText weight="bold" size={17}>
            {t('titleMany', { round: round.round })}
          </AppText>
          <ChallengeDots views={views} />
        </View>
        <ChallengeCard round={round} onNavigate={() => setOpen(false)} />
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 30,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
});
