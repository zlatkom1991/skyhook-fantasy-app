import { Stack } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Switch, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { Chips } from '@/components/duels/duel-new';
import { PushRow } from '@/components/push-row';
import { PushedScreen } from '@/components/screen';
import { AppText, Section } from '@/components/ui';
import {
  useGetNotificationSettingsQuery,
  useUpdateNotificationSettingsMutation,
} from '@/features/notifications/notificationsApi';
import type {
  NotificationChannel,
  NotificationSettingsChanges,
  NotificationType,
} from '@/shared/features/notifications/types';
import { colors, radius } from '@/lib/theme';

// The site's groups, in its order.
const GROUPS: { key: string; types: NotificationType[] }[] = [
  {
    key: 'game',
    types: [
      'round_lock',
      'round_result',
      'duel_matched',
      'duel_reminder',
      'duel_result',
      'cup_draw',
      'cup_tie',
      'cup_reminder',
      'cup_result',
      'cup_champion',
      'mini_league_drawn',
      'mini_league_result',
      'mini_league_finished',
    ],
  },
  { key: 'draft', types: ['draft_turn', 'draft_start', 'transfer_plans'] },
  { key: 'league', types: ['league_join'] },
  {
    key: 'rewards',
    types: [
      'gift',
      'achievement',
      'challenge',
      'vip_reward',
      'duel_season',
      'referral_joined',
      'referral_reward',
      'referral_welcome',
    ],
  },
];
// Push first: what a phone is for.
const CHANNELS: NotificationChannel[] = ['push', 'in_app', 'email'];

/**
 * Notification settings (the site's page, for a phone): a channel picked
 * on top (push, in the app, email), then each kind on or off for it, by
 * group; the round reminder's lead, quiet hours, and push on this phone.
 */
export default function NotificationSettingsScreen() {
  const t = useTranslations('Notifications.settings');
  const { data: settings, isLoading, refetch, isFetching } = useGetNotificationSettingsQuery();
  const [update] = useUpdateNotificationSettingsMutation();
  const [channel, setChannel] = useState<NotificationChannel>('push');

  const save = (changes: NotificationSettingsChanges) => {
    update(changes)
      .unwrap()
      .catch(() => Alert.alert(t('error')));
  };

  if (isLoading || !settings) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: t('title') }} />
        <ActivityIndicator color={colors.muted} />
      </View>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: t('title') }} />
      <PushedScreen refreshing={isFetching && !isLoading} onRefresh={() => void refetch()}>
        <AppText size={14} tone="muted" style={{ lineHeight: 20 }}>
          {t('intro')}
        </AppText>

        <Section>
          <Chips<NotificationChannel>
            label={t('kind')}
            options={CHANNELS}
            picked={channel}
            onPick={setChannel}
            render={(option) => (
              <AppText weight="semibold" size={13}>
                {t(`channels.${option}`)}
              </AppText>
            )}
          />
          {GROUPS.map((group) => (
            <View key={group.key} style={{ gap: 2 }}>
              <AppText weight="bold" size={11} tone="faint" style={styles.group}>
                {t(`groups.${group.key}`)}
              </AppText>
              {group.types.map((type, index) => {
                const on = settings.types[type]?.[channel] ?? false;
                const label = `${t(`types.${type}.label`)}: ${t(`channels.${channel}`)}`;
                return (
                  <Pressable
                    key={type}
                    accessibilityRole="switch"
                    accessibilityLabel={label}
                    accessibilityState={{ checked: on }}
                    onPress={() => save({ types: { [type]: { [channel]: !on } } })}
                    style={[styles.row, index > 0 && styles.divided]}>
                    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                      <AppText weight="semibold" size={14}>
                        {t(`types.${type}.label`)}
                      </AppText>
                      <AppText size={12} tone="muted" style={{ lineHeight: 16 }}>
                        {t(`types.${type}.hint`)}
                      </AppText>
                    </View>
                    <Switch
                      value={on}
                      onValueChange={(next) => save({ types: { [type]: { [channel]: next } } })}
                      trackColor={{ true: colors.swish }}
                      accessibilityElementsHidden
                      importantForAccessibility="no"
                    />
                  </Pressable>
                );
              })}
            </View>
          ))}
        </Section>

        <Section title={t('lead.title')}>
          <AppText size={13} tone="muted" style={{ marginTop: -4, lineHeight: 18 }}>
            {t('lead.hint')}
          </AppText>
          <Chips<number>
            label={t('lead.title')}
            options={settings.leads}
            picked={settings.lead_hours}
            onPick={(hours) => save({ lead_hours: hours })}
            render={(hours) => (
              <AppText weight="semibold" size={13}>
                {t('lead.hours', { hours })}
              </AppText>
            )}
          />
        </Section>

        <Section>
          <View style={styles.row}>
            <View style={{ flex: 1, gap: 2 }}>
              <AppText weight="semibold" size={17}>
                {t('quiet.title')}
              </AppText>
              <AppText size={13} tone="muted" style={{ lineHeight: 18 }}>
                {t('quiet.hint')}
              </AppText>
            </View>
            <Switch
              accessibilityLabel={t('quiet.title')}
              value={settings.quiet}
              onValueChange={(quiet) => save({ quiet })}
              trackColor={{ true: colors.swish }}
            />
          </View>
        </Section>

        <PushRow />
      </PushedScreen>
    </>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  group: { letterSpacing: 1, textTransform: 'uppercase', marginTop: 10, marginBottom: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderRadius: radius.sm },
  divided: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.08)' },
});
