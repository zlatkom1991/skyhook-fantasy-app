import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import { useCallback, type ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { AppText, Section } from '@/components/ui';
import { useGetNavHintsQuery, type NavHints } from '@/features/navigation/navHintsApi';
import { useFollow } from '@/lib/site';
import { colors, radius } from '@/lib/theme';

const ITEMS: { key: keyof NavHints; label: string; href: string; icon: ComponentProps<typeof Ionicons>['name'] }[] = [
  { key: 'duels', label: 'duels', href: '/duels', icon: 'flash-outline' },
  { key: 'cup', label: 'cup', href: '/cup', icon: 'trophy-outline' },
  { key: 'mini_leagues', label: 'miniLeagues', href: '/mini-leagues', icon: 'grid-outline' },
];

/**
 * The competitions (the site's nav group): duels here in the app, the
 * Cup and mini leagues on the site, a gold dot (and why) while the manager could get in
 * and isn't.
 */
export function Competitions() {
  const t = useTranslations('AppNav');
  const follow = useFollow();
  const { data: hints, refetch } = useGetNavHintsQuery();
  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch]),
  );

  return (
    <Section title={t('competitions')}>
      <View style={styles.list}>
        {ITEMS.map((item, index) => {
          const hinted = Boolean(hints?.[item.key]);
          return (
            <Pressable
              key={item.key}
              accessibilityRole="link"
              accessibilityHint={hinted ? t(`hints.${item.key}`) : undefined}
              onPress={() => follow(item.href)}
              style={({ pressed }) => [
                styles.row,
                { backgroundColor: index % 2 ? colors.rowAlt : colors.row },
                pressed && { opacity: 0.7 },
              ]}>
              <Ionicons name={item.icon} size={18} color="rgba(255,255,255,0.75)" />
              <View style={{ flex: 1, minWidth: 0 }}>
                <AppText weight="semibold">{t(item.label)}</AppText>
                {hinted ? (
                  <AppText size={12} style={{ color: '#fcd34d' }} numberOfLines={1}>
                    {t(`hints.${item.key}`)}
                  </AppText>
                ) : null}
              </View>
              {hinted ? <View style={styles.dot} /> : null}
              <Ionicons
                name={item.key === 'duels' ? 'chevron-forward' : 'open-outline'}
                size={15}
                color="rgba(255,255,255,0.35)"
              />
            </Pressable>
          );
        })}
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  list: { borderRadius: radius.md, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#fcd34d',
    shadowColor: '#fcd34d',
    shadowOpacity: 0.6,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 0 },
  },
});
