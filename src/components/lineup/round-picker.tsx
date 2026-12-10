import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { BottomSheet } from '@/components/sheet';
import { AppText } from '@/components/ui';
import { useGetTeamRoundsQuery } from '@/features/round-history/roundsApi';
import { colors, radius } from '@/lib/theme';

/**
 * The team's rounds this season, newest first, each with its points:
 * picking one shows it (the current one: the lineup as it stands).
 */
export function RoundPicker({
  open,
  teamId,
  currentId,
  shownId,
  onPick,
  onClose,
}: {
  open: boolean;
  teamId: number;
  currentId: number;
  shownId: number;
  onPick: (roundId: number) => void;
  onClose: () => void;
}) {
  const t = useTranslations('TeamLineup.history');
  const { data } = useGetTeamRoundsQuery(teamId, { skip: !open });
  const rounds = [...(data ?? [])].sort((a, b) => b.round_number - a.round_number);

  return (
    <BottomSheet visible={open} onClose={onClose}>
      <AppText weight="bold" size={16}>
        {t('pickRound')}
      </AppText>
      <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ gap: 6 }}>
        {rounds.map((round) => {
          const picked = round.id === shownId;
          return (
            <Pressable
              key={round.id}
              accessibilityRole="button"
              accessibilityState={{ selected: picked }}
              onPress={() => onPick(round.id)}
              style={[styles.row, picked && styles.picked]}>
              <AppText weight="semibold" size={14} style={{ flex: 1 }}>
                {round.id === currentId
                  ? t('currentRound', { number: round.round_number })
                  : round.points !== null
                    ? t('pastRoundWithPoints', { number: round.round_number, points: round.points })
                    : t('pastRound', { number: round.round_number })}
              </AppText>
              {round.rank ? (
                <AppText tone="muted" size={12}>
                  {`#${round.rank}`}
                </AppText>
              ) : null}
              {picked ? (
                <View>
                  <AppText style={{ color: '#4ade80' }}>✓</AppText>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    height: 46,
    borderRadius: radius.md,
    backgroundColor: colors.row,
  },
  picked: { borderWidth: 1, borderColor: '#4ade80' },
});
