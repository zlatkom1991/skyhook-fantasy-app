import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { AppText } from '@/components/ui';
import type { AppNotification } from '@/shared/features/notifications/types';
import {
  notificationParts,
  type MatchView,
  type NotificationIcon,
  type NotificationParts,
  type NotificationTone,
} from '@/shared/features/notifications/view';
import { SITE_URL } from '@/lib/config';
import { colors } from '@/lib/theme';

const ICONS: Record<NotificationIcon, ComponentProps<typeof Ionicons>['name']> = {
  alert: 'warning-outline',
  calendar: 'calendar-outline',
  draft: 'swap-horizontal',
  gift: 'gift-outline',
  medal: 'medal-outline',
  timer: 'timer-outline',
  repeat: 'repeat',
  chart: 'trending-up',
  star: 'star-outline',
  crown: 'diamond-outline',
  swords: 'flash-outline',
  userPlus: 'person-add-outline',
  trophy: 'trophy-outline',
  grid: 'grid-outline',
};

const TONES: Record<NotificationTone, string> = {
  red: '#f87171',
  green: '#4ade80',
  blue: '#8ea8ff',
  gold: '#E9CC7A',
  vip: colors.vip,
  purple: '#c4a7ff',
};

const RESULT = {
  win: { background: 'rgba(34,197,94,0.15)', text: '#86efac' },
  loss: { background: 'rgba(239,68,68,0.15)', text: '#fca5a5' },
  draw: { background: 'rgba(255,255,255,0.1)', text: 'rgba(255,255,255,0.75)' },
} as const;

/** A notification's parts, worded in the app's language (null: a kind it doesn't know). */
export function useNotificationParts(): (notification: AppNotification) => NotificationParts | null {
  const t = useTranslations('Notifications.types');
  const tMatch = useTranslations('Notifications.match');
  const tAchievement = useTranslations('Profile.achievements');
  const tShop = useTranslations('Shop.items');
  return (notification) =>
    notificationParts(notification, {
      t,
      tMatch,
      tAchievement,
      itemName: (key) => (tShop.has(key) ? tShop(key) : key),
    });
}

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 86_400],
  ['month', 30 * 86_400],
  ['week', 7 * 86_400],
  ['day', 86_400],
  ['hour', 3_600],
  ['minute', 60],
];

/** "3 days ago", "pre 3 dana": Serbian in Latin script, as the site's copy. */
function useAgo(): (date: Date, now: Date) => string {
  const locale = useLocale();
  const format = new Intl.RelativeTimeFormat(locale === 'sr' ? 'sr-Latn' : locale, { numeric: 'auto' });
  return (date, now) => {
    const seconds = Math.round((date.getTime() - now.getTime()) / 1000);
    for (const [unit, size] of UNITS) {
      if (Math.abs(seconds) >= size) return format.format(Math.round(seconds / size), unit);
    }
    return format.format(0, 'minute');
  };
}

/**
 * Where a notification leads: a team's own page here in the app, the
 * rest (the Cup, a mini league, the wallet) on the site.
 */
function useFollow(): (href: string) => void {
  const locale = useLocale();
  return (href) => {
    const team = href.match(/^\/team\/(\d+)/);
    if (team) {
      router.push({ pathname: '/team/[id]', params: { id: team[1] } });
      return;
    }
    const prefix = locale === 'en' ? '' : `/${locale}`;
    WebBrowser.openBrowserAsync(`${SITE_URL}${prefix}${href === '/' ? '' : href}`).catch(() => {});
  };
}

/**
 * One notification, as the site's: its icon, then the title over quiet
 * text (or a match's result, score up front), the time and a small
 * outlined way on under it. The whole row follows it.
 */
export function NotificationRow({
  notification,
  parts,
  now,
}: {
  notification: AppNotification;
  parts: NotificationParts;
  now: Date;
}) {
  const t = useTranslations('Notifications');
  const ago = useAgo();
  const follow = useFollow();
  const tone = TONES[parts.tone];
  const action = parts.action;

  return (
    <Pressable
      accessibilityRole={action ? 'button' : undefined}
      disabled={!action}
      onPress={action ? () => follow(action.href) : undefined}
      style={({ pressed }) => [styles.row, !notification.read && styles.unread, pressed && { opacity: 0.7 }]}>
      <View style={[styles.icon, { backgroundColor: `${tone}26` }]}>
        <Ionicons name={ICONS[parts.icon]} size={17} color={tone} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        {parts.match ? (
          <MatchResult match={parts.match} />
        ) : (
          <>
            <AppText weight="semibold" size={14} style={{ lineHeight: 19 }}>
              {parts.title}
            </AppText>
            {parts.text ? (
              <AppText size={13} style={styles.text}>
                {parts.text}
              </AppText>
            ) : null}
          </>
        )}
        <View style={styles.foot}>
          <AppText size={11} tone="faint" numberOfLines={1} style={{ flexShrink: 1 }}>
            {ago(new Date(notification.created_at), now)}
          </AppText>
          {action ? (
            <View style={styles.action}>
              <AppText weight="semibold" size={12} style={{ color: 'rgba(255,255,255,0.85)' }}>
                {action.label}
              </AppText>
            </View>
          ) : null}
        </View>
      </View>
      {!notification.read ? (
        <View accessibilityRole="image" accessibilityLabel={t('unread')} style={styles.dot} />
      ) : null}
    </Pressable>
  );
}

/** A match's result up front: the result, the score large, who it was against, where under it. */
function MatchResult({ match }: { match: MatchView }) {
  const t = useTranslations('Notifications.match');
  const result = RESULT[match.result];
  return (
    <View style={{ gap: 2 }}>
      <View style={[styles.chip, { backgroundColor: result.background }]}>
        <AppText weight="bold" size={10} style={{ color: result.text, letterSpacing: 1, textTransform: 'uppercase' }}>
          {t(match.result)}
        </AppText>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
        <AppText weight="bold" size={22} style={{ fontVariant: ['tabular-nums'], lineHeight: 28 }}>
          {`${match.score} : ${match.opponentScore}`}
        </AppText>
        <AppText size={13} numberOfLines={1} style={{ flexShrink: 1, color: 'rgba(255,255,255,0.7)' }}>
          {t('against', { opponent: match.opponent })}
        </AppText>
      </View>
      <AppText size={12} style={{ color: 'rgba(255,255,255,0.55)', lineHeight: 17 }}>
        {match.context}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  unread: { backgroundColor: 'rgba(91,116,230,0.09)' },
  icon: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  text: { color: 'rgba(255,255,255,0.6)', lineHeight: 18, fontVariant: ['tabular-nums'] },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 2 },
  action: {
    flexShrink: 0,
    height: 28,
    paddingHorizontal: 10,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chip: { alignSelf: 'flex-start', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 1 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.swish, marginTop: 6 },
});
