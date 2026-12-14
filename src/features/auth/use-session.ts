import * as Device from 'expo-device';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect } from 'react';

import { API_ORIGIN } from '@/lib/config';
import { api } from '@/lib/store/api';
import { tokenChanged } from '@/lib/store/session';
import { useAppDispatch, useAppSelector } from '@/lib/store/store';
import { useExchangeCodeMutation, useLogoutMutation } from './authApi';
import { readToken, saveToken } from './token';
import { useForgetDeviceMutation } from '@/features/push/pushApi';
import { savedPushToken, savePushToken } from '@/features/push/push';
import type { OAuthProvider } from './types';

/** Reads the kept token once, at start. */
export function useRestoreSession(): void {
  const dispatch = useAppDispatch();
  useEffect(() => {
    readToken().then((token) => dispatch(tokenChanged(token)));
  }, [dispatch]);
}

export function useToken(): string | null | undefined {
  return useAppSelector((state) => state.session.token);
}

export type SignInResult = { ok: true } | { ok: false; error: string | null };

/**
 * The site's own OAuth sign-in, in the system's browser sheet. The API
 * sends it back to the app with a one-time code, which becomes this
 * device's token.
 */
export function useSignIn() {
  const dispatch = useAppDispatch();
  const [exchange, { isLoading }] = useExchangeCodeMutation();

  const signIn = useCallback(
    async (provider: OAuthProvider, locale: string): Promise<SignInResult> => {
      const back = Linking.createURL('auth');
      const params = new URLSearchParams({ app: back, locale });
      const url = `${API_ORIGIN}/auth/${provider}/redirect?${params.toString()}`;

      const result = await WebBrowser.openAuthSessionAsync(url, back);
      if (result.type !== 'success') return { ok: false, error: null };

      const query = Linking.parse(result.url).queryParams ?? {};
      const code = typeof query.code === 'string' ? query.code : null;
      if (code === null) {
        return { ok: false, error: typeof query.error === 'string' ? query.error : 'oauth-failed' };
      }
      try {
        const { token } = await exchange({
          code,
          device_name: Device.deviceName ?? Device.modelName ?? 'device',
        }).unwrap();
        await saveToken(token);
        dispatch(api.util.resetApiState());
        dispatch(tokenChanged(token));
        return { ok: true };
      } catch {
        return { ok: false, error: 'oauth-failed' };
      }
    },
    [dispatch, exchange],
  );

  return { signIn, signingIn: isLoading };
}

export function useSignOut() {
  const dispatch = useAppDispatch();
  const [logout, { isLoading }] = useLogoutMutation();
  const [forgetDevice] = useForgetDeviceMutation();

  const signOut = useCallback(async () => {
    // This phone's push goes with the session.
    const pushed = await savedPushToken();
    if (pushed) {
      await forgetDevice(pushed)
        .unwrap()
        .catch(() => {});
      await savePushToken(null);
    }
    try {
      await logout().unwrap();
    } catch {
      // Signed out on the device either way.
    }
    await saveToken(null);
    dispatch(tokenChanged(null));
    dispatch(api.util.resetApiState());
  }, [dispatch, logout, forgetDevice]);

  return { signOut, signingOut: isLoading };
}
