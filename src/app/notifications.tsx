import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, SectionList, StyleSheet, View } from 'react-native';
import { useNow, useTranslations } from 'use-intl';

import { NotificationRow, useNotificationParts } from '@/components/notifications/notification-row';
import { AppText } from '@/components/ui';
import {
  useGetNotificationsQuery,
  useMarkAllNotificationsReadMutation,
} from '@/features/notifications/notificationsApi';
import type { AppNotification, NotificationCategory } from '@/shared/features/notifications/types';
import type { NotificationParts } from '@/shared/features/notifications/view';
import { colors } from '@/lib/theme';

const TABS: (NotificationCategory | null)[] = [null, 'game', 'draft', 'league', 'rewards'];

type Entry = { row: AppNotification; parts: NotificationParts };

/**
 * The site's notifications: a tab per kind, "today" and "earlier", a page
 * at a time as it scrolls. Opening them reads them all (the bell goes to
 * 0), while the ones that were new stay marked here.
 */
export default function NotificationsScreen() {
  const t = useTranslations('Notifications');
  const tSettings = useTranslations('Notifications.settings');
  const [category, setCategory] = useState<NotificationCategory | null>(null);
  const [before, setBefore] = useState<number | null>(null);
  const { data, isLoading, isFetching, refetch } = useGetNotificationsQuery(
    { category, before },
    { refetchOnMountOrArgChange: true },
  );
  const [markAll] = useMarkAllNotificationsReadMutation();
  const partsOf = useNotificationParts();
  const now = useNow({ updateInterval: 60_000 });

  // Read once opened, once the first page is here.
  const marked = useRef(false);
  useEffect(() => {
    if (marked.current || !data) return;
    marked.current = true;
    if (data.data.some((row) => !row.read)) void markAll();
  }, [data, markAll]);

  const entries = (data?.data ?? [])
    .map((row) => ({ row, parts: partsOf(row) }))
    .filter((entry): entry is Entry => entry.parts !== null);
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const sections = [
    { key: 'today', data: entries.filter(({ row }) => new Date(row.created_at) >= startOfToday) },
    { key: 'earlier', data: entries.filter(({ row }) => new Date(row.created_at) < startOfToday) },
  ].filter((section) => section.data.length > 0);

  const pick = (next: NotificationCategory | null) => {
    setCategory(next);
    setBefore(null);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen
        options={{
          title: t('title'),
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tSettings('title')}
              hitSlop={10}
              onPress={() => router.push('/notification-settings')}>
              <Ionicons name="settings-outline" size={21} color={colors.foreground} />
            </Pressable>
          ),
        }}
      />
      <View style={styles.tabsWrap}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
          {TABS.map((key) => {
            const picked = category === key;
            return (
              <Pressable
                key={key ?? 'all'}
                accessibilityRole="tab"
                accessibilityState={{ selected: picked }}
                onPress={() => pick(key)}
                style={[styles.tab, picked && styles.tabPicked]}>
                <AppText weight="semibold" size={13} style={{ color: picked ? '#000' : 'rgba(255,255,255,0.7)' }}>
                  {t(`tabs.${key ?? 'all'}`)}
                </AppText>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <SectionList
        sections={sections}
        keyExtractor={(entry) => String(entry.row.id)}
        stickySectionHeadersEnabled={false}
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={
          <RefreshControl
            refreshing={isFetching && !isLoading && before === null}
            onRefresh={() => {
              if (before === null) refetch();
              else setBefore(null);
            }}
            tintColor={colors.muted}
          />
        }
        renderSectionHeader={({ section }) => (
          <AppText weight="bold" size={11} tone="faint" style={styles.group}>
            {t(`groups.${section.key}`)}
          </AppText>
        )}
        renderItem={({ item }) => <NotificationRow notification={item.row} parts={item.parts} now={now} />}
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (data?.next && !isFetching) setBefore(data.next);
        }}
        ListEmptyComponent={
          isLoading ? (
            <ActivityIndicator color={colors.muted} style={{ marginTop: 32 }} />
          ) : data ? (
            <AppText tone="muted" size={14} style={styles.empty}>
              {t('empty')}
            </AppText>
          ) : undefined
        }
        ListFooterComponent={
          isFetching && before !== null ? <ActivityIndicator color={colors.muted} style={{ marginVertical: 16 }} /> : undefined
        }
        contentContainerStyle={{ paddingBottom: 32 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  tabsWrap: { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  tabs: { gap: 6, paddingHorizontal: 12, paddingVertical: 10 },
  tab: {
    height: 32,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabPicked: { backgroundColor: '#fff', borderColor: '#fff' },
  group: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 4, letterSpacing: 1, textTransform: 'uppercase' },
  empty: { textAlign: 'center', paddingHorizontal: 24, paddingVertical: 40 },
});
