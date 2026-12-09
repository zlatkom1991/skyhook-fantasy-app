import { StyleSheet, View } from 'react-native';
import { useFormatter } from 'use-intl';

import { AppText } from '@/components/ui';
import { colors } from '@/lib/theme';

/** The two balances, as small pills: Swish (earned) and Rings (bought). */
export function Wallet({ swish, rings }: { swish: number; rings: number }) {
  const format = useFormatter();
  return (
    <View style={styles.row}>
      <Pill color={colors.swish} label="Swish" value={format.number(swish)} />
      <Pill color={colors.rings} label="Rings" value={format.number(rings)} />
    </View>
  );
}

function Pill({ color, label, value }: { color: string; label: string; value: string }) {
  return (
    <View style={styles.pill} accessibilityLabel={`${label} ${value}`}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <AppText weight="semibold" size={13}>
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
