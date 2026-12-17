import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { PushRow } from '@/components/push-row';
import { Screen } from '@/components/screen';
import { AppText, Button, Section } from '@/components/ui';
import { useGetMeQuery, useUpdateLocaleMutation } from '@/features/auth/authApi';
import { useSignOut } from '@/features/auth/use-session';
import { LOCALES } from '@/i18n/locale';
import { colors, radius } from '@/lib/theme';

const LANGUAGE_NAMES: Record<string, string> = { en: 'English', sr: 'Srpski' };

export default function MoreScreen() {
  const t = useTranslations('App.more');
  const tSettings = useTranslations('Notifications.settings');
  const { data: user } = useGetMeQuery();
  const [updateLocale] = useUpdateLocaleMutation();
  const { signOut, signingOut } = useSignOut();

  return (
    <Screen>
      <Section>
        <View style={styles.profile}>
          {user?.avatar_url ? (
            <Image source={{ uri: user.avatar_url }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarEmpty]}>
              <AppText weight="bold" size={20}>
                {(user?.username ?? '?').slice(0, 1).toUpperCase()}
              </AppText>
            </View>
          )}
          <View style={{ flex: 1, minWidth: 0 }}>
            <AppText weight="bold" size={18} numberOfLines={1}>
              {user?.username}
            </AppText>
            <AppText tone="muted" size={13} numberOfLines={1}>
              {user?.country?.name ?? user?.email}
            </AppText>
          </View>
          {user?.vip ? (
            <View style={styles.vip}>
              <AppText weight="bold" size={12} style={{ color: colors.vip }}>
                VIP
              </AppText>
            </View>
          ) : null}
        </View>
      </Section>

      <Section title={t('language')}>
        <View style={styles.segment}>
          {LOCALES.map((locale) => {
            const active = user?.locale === locale;
            return (
              <Pressable
                key={locale}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => !active && updateLocale(locale)}
                style={[styles.segmentItem, active && styles.segmentActive]}>
                <AppText weight={active ? 'semibold' : 'regular'} tone={active ? 'default' : 'muted'}>
                  {LANGUAGE_NAMES[locale]}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </Section>

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/notification-settings')}
        style={({ pressed }) => [styles.link, pressed && { opacity: 0.7 }]}>
        <Ionicons name="notifications-outline" size={18} color="rgba(255,255,255,0.75)" />
        <AppText weight="semibold" style={{ flex: 1 }}>
          {tSettings('title')}
        </AppText>
        <Ionicons name="chevron-forward" size={15} color="rgba(255,255,255,0.35)" />
      </Pressable>

      <PushRow />

      <Button label={t('signOut')} onPress={signOut} loading={signingOut} variant="danger" style={styles.signOut} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 15,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 56, height: 56, borderRadius: 28 },
  avatarEmpty: { backgroundColor: colors.highlight, alignItems: 'center', justifyContent: 'center' },
  vip: { borderColor: colors.vip, borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  segment: { flexDirection: 'row', backgroundColor: colors.field, borderRadius: radius.md, padding: 4, gap: 4 },
  segmentItem: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: radius.sm },
  segmentActive: { backgroundColor: colors.row },
  signOut: { backgroundColor: colors.surface, borderWidth: 0 },
});
