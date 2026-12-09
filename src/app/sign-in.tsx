import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocale, useTranslations } from 'use-intl';

import { AppText, Button } from '@/components/ui';
import type { OAuthProvider } from '@/features/auth/types';
import { useSignIn } from '@/features/auth/use-session';
import { colors, fonts } from '@/lib/theme';

const AUTH_ERRORS = ['oauth-failed', 'email-already-registered', 'already-linked'];

export default function SignInScreen() {
  const t = useTranslations('Login');
  const tApp = useTranslations('App.signIn');
  const tErrors = useTranslations('Auth.errors');
  const locale = useLocale();
  const { signIn } = useSignIn();
  const [pending, setPending] = useState<OAuthProvider | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function start(provider: OAuthProvider) {
    setError(null);
    setPending(provider);
    const result = await signIn(provider, locale);
    setPending(null);
    if (!result.ok && result.error) {
      setError(AUTH_ERRORS.includes(result.error) ? result.error : 'fallback');
    }
  }

  return (
    <View style={styles.screen}>
      <Image source={require('@/assets/images/auth-background.webp')} style={StyleSheet.absoluteFill} contentFit="cover" />
      <View style={[StyleSheet.absoluteFill, styles.shade]} />
      <SafeAreaView style={styles.content}>
        <View style={styles.brand}>
          <Image source={require('@/assets/images/nav-logo.svg')} style={styles.logo} contentFit="contain" />
          <View>
            <AppText weight="semibold" size={26} style={styles.brandName}>
              SkyHook <AppText size={26} style={styles.brandLight}>Fantasy</AppText>
            </AppText>
            <AppText tone="muted" size={13}>
              {tApp('tagline')}
            </AppText>
          </View>
        </View>

        <View style={styles.card}>
          <AppText weight="bold" size={26}>
            {t('title')}
          </AppText>
          <AppText tone="muted" style={styles.subtitle}>
            {t('subtitle')}
          </AppText>

          <View style={styles.buttons}>
            <Button
              label={t('oauth.google')}
              onPress={() => start('google')}
              loading={pending === 'google'}
              disabled={pending !== null}
              icon={<FontAwesome6 name="google" size={18} color={colors.background} />}
            />
            <Button
              label={t('oauth.discord')}
              onPress={() => start('discord')}
              loading={pending === 'discord'}
              disabled={pending !== null}
              variant="secondary"
              style={{ backgroundColor: colors.discord, borderWidth: 0 }}
              icon={<FontAwesome6 name="discord" size={18} color={colors.foreground} />}
            />
          </View>

          {error ? (
            <AppText size={14} style={styles.error}>
              {tErrors(error)}
            </AppText>
          ) : null}

          <AppText tone="faint" size={12} style={styles.legal}>
            {t('legal')}
          </AppText>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  shade: { backgroundColor: 'rgba(8, 8, 11, 0.55)' },
  content: { flex: 1, justifyContent: 'space-between', padding: 20 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 24 },
  logo: { width: 40, height: 48 },
  brandName: { letterSpacing: -0.3 },
  brandLight: { fontFamily: fonts.regular, opacity: 0.85 },
  card: {
    backgroundColor: 'rgba(20, 20, 24, 0.72)',
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 24,
    padding: 22,
    gap: 6,
  },
  subtitle: { marginBottom: 14, lineHeight: 21 },
  buttons: { gap: 10 },
  error: { color: colors.destructive, marginTop: 10, lineHeight: 20 },
  legal: { marginTop: 14, lineHeight: 17 },
});
