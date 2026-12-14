import Ionicons from '@expo/vector-icons/Ionicons';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { AppText, Button } from '@/components/ui';
import { pushAvailable, pushState } from '@/features/push/push';
import { useEnablePush } from '@/features/push/use-push';
import { colors, radius } from '@/lib/theme';

// Put away once ("Not now"): it doesn't come back; More keeps the switch.
const DISMISSED_KEY = 'push_card_dismissed';

/**
 * On the home screen until answered: what push brings, and the way to
 * turn it on (the phone's own question follows). Only while it hasn't
 * been asked yet.
 */
export function PushCard() {
  const t = useTranslations('App.push');
  const enable = useEnablePush();
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let current = true;
    (async () => {
      if (!pushAvailable()) return;
      const dismissed = await SecureStore.getItemAsync(DISMISSED_KEY).catch(() => null);
      if (current && dismissed !== '1' && (await pushState()) === 'undetermined') setShown(true);
    })();
    return () => {
      current = false;
    };
  }, []);

  if (!shown) return null;
  const close = () => {
    setShown(false);
    SecureStore.setItemAsync(DISMISSED_KEY, '1').catch(() => {});
  };

  return (
    <View style={styles.card}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
        <View style={styles.icon}>
          <Ionicons name="notifications" size={18} color={colors.vip} />
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <AppText weight="bold" size={15}>
            {t('title')}
          </AppText>
          <AppText size={13} tone="muted" style={{ lineHeight: 18 }}>
            {t('text')}
          </AppText>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t('later')} onPress={close} hitSlop={10}>
          <Ionicons name="close" size={18} color="rgba(255,255,255,0.5)" />
        </Pressable>
      </View>
      <Button
        label={t('enable')}
        loading={busy}
        onPress={async () => {
          setBusy(true);
          await enable(true);
          setBusy(false);
          close();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 12,
    padding: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(243,215,122,0.3)',
    backgroundColor: 'rgba(243,215,122,0.06)',
  },
  icon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(243,215,122,0.12)',
  },
});
