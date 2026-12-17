import '@/lib/intl-polyfill';
import {
  Geist_400Regular,
  Geist_500Medium,
  Geist_600SemiBold,
  Geist_700Bold,
  useFonts,
} from '@expo-google-fonts/geist';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Provider } from 'react-redux';
import { IntlProvider, useTranslations } from 'use-intl';

import { RoundPromptSheet } from '@/components/round-prompt/round-prompt';
import { AppText, Button } from '@/components/ui';
import { useGetMeQuery } from '@/features/auth/authApi';
import { useRestoreSession, useToken } from '@/features/auth/use-session';
import { PushHost } from '@/features/push/use-push';
import { deviceLocale, isLocale, MESSAGES, type Locale } from '@/i18n/locale';
import { store } from '@/lib/store/store';
import { colors } from '@/lib/theme';

SplashScreen.preventAutoHideAsync();

// A screen pushed over the tabs: a header with a plain back arrow.
const pushedHeader = {
  headerShown: true,
  headerBackButtonDisplayMode: 'minimal',
  headerTintColor: colors.foreground,
  headerStyle: { backgroundColor: colors.background },
  headerTitleStyle: { fontFamily: 'Geist_600SemiBold' },
} as const;

const navTheme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: colors.background, card: colors.background, text: colors.foreground },
};

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Provider store={store}>
        <Root />
      </Provider>
    </GestureHandlerRootView>
  );
}

function Root() {
  const [fontsLoaded] = useFonts({ Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold });
  useRestoreSession();
  const token = useToken();
  const me = useGetMeQuery(undefined, { skip: !token });

  const user = token ? me.data : undefined;
  // Still finding out who this is: the splash stays up.
  const settling = token === undefined || (Boolean(token) && me.isLoading);
  const ready = fontsLoaded && !settling;
  // Signed in, but the API couldn't be reached to say who.
  const unreachable = Boolean(token) && !user && me.isError;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  const locale: Locale = useMemo(
    () => (user && isLocale(user.locale) ? user.locale : deviceLocale()),
    [user],
  );

  if (!ready) return null;

  const signedIn = Boolean(user);
  const onboarding = Boolean(user?.needs_onboarding);

  return (
    <IntlProvider locale={locale} messages={MESSAGES[locale]} timeZone="Europe/Belgrade">
      <ThemeProvider value={navTheme}>
        <StatusBar style="light" />
        {unreachable ? (
          <Unreachable onRetry={me.refetch} />
        ) : (
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
            <Stack.Protected guard={signedIn && !onboarding}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen
                name="team/[id]"
                options={pushedHeader}
              />
              <Stack.Screen name="notifications" options={pushedHeader} />
              <Stack.Screen name="notification-settings" options={pushedHeader} />
              <Stack.Screen name="duels" options={pushedHeader} />
              <Stack.Screen name="cup" options={pushedHeader} />
              <Stack.Screen name="leagues/index" options={pushedHeader} />
              <Stack.Screen name="leagues/[id]" options={pushedHeader} />
              <Stack.Screen name="mini-leagues/index" options={pushedHeader} />
              <Stack.Screen name="mini-leagues/[id]" options={pushedHeader} />
            </Stack.Protected>
            <Stack.Protected guard={signedIn && onboarding}>
              <Stack.Screen name="onboarding" />
            </Stack.Protected>
            <Stack.Protected guard={!signedIn}>
              <Stack.Screen name="sign-in" />
            </Stack.Protected>
          </Stack>
        )}
        {/* Before a round, once: its challenges and your duels. */}
        {signedIn && !onboarding && !unreachable ? <RoundPromptSheet /> : null}
        {/* Push: this phone's token, and where a tap on one goes. */}
        {signedIn && !unreachable ? <PushHost /> : null}
      </ThemeProvider>
    </IntlProvider>
  );
}

function Unreachable({ onRetry }: { onRetry: () => void }) {
  const t = useTranslations('App.offline');
  return (
    <View style={styles.center}>
      <AppText weight="semibold" size={20}>
        {t('title')}
      </AppText>
      <AppText tone="muted" style={{ textAlign: 'center' }}>
        {t('text')}
      </AppText>
      <Button label={t('retry')} onPress={onRetry} style={{ marginTop: 8, alignSelf: 'stretch' }} />
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 10,
  },
});
