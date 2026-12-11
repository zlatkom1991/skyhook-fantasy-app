import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { AppText } from '@/components/ui';
import { useGetNotificationCountQuery } from '@/features/notifications/notificationsApi';
import { colors } from '@/lib/theme';

// The count is asked for again this often while the screen is open.
const POLL_MS = 60_000;

/** The bell: how many are new, and a tap opens them. */
export function NotificationBell() {
  const t = useTranslations('Notifications');
  const { data: count = 0, refetch } = useGetNotificationCountQuery(undefined, {
    pollingInterval: POLL_MS,
    skipPollingIfUnfocused: true,
  });
  // Back on the screen: asked again (they may have been read meanwhile).
  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch]),
  );

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('bell', { count })}
      onPress={() => router.push('/notifications')}
      hitSlop={8}
      style={({ pressed }) => [styles.bell, pressed && { opacity: 0.7 }]}>
      <Ionicons name="notifications-outline" size={20} color={colors.foreground} />
      {count > 0 ? (
        <View style={styles.badge}>
          <AppText weight="bold" size={10} style={{ color: '#fff', fontVariant: ['tabular-nums'] }}>
            {count > 99 ? '99+' : String(count)}
          </AppText>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bell: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.swish,
    borderWidth: 2,
    borderColor: colors.background,
  },
});
