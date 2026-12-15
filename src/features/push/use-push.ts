import * as Notifications from 'expo-notifications';
import { useCallback, useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import { useRegisterDeviceMutation } from './pushApi';
import { pushToken, savePushToken } from './push';
import { api } from '@/lib/store/api';
import { useAppDispatch } from '@/lib/store/store';
import { useFollow } from '@/lib/site';

/** Turn push on for this phone: the token (asking when `ask`), sent to the API. */
export function useEnablePush(): (ask: boolean) => Promise<boolean> {
  const [register] = useRegisterDeviceMutation();
  return useCallback(
    async (ask: boolean) => {
      const token = await pushToken(ask);
      if (!token) return false;
      try {
        await register({ token, platform: Platform.OS === 'android' ? 'android' : 'ios' }).unwrap();
        await savePushToken(token);
        return true;
      } catch {
        return false;
      }
    },
    [register],
  );
}

/**
 * While signed in: the phone's token sent again (it can change; only if
 * push was allowed, never asking here), a push arriving refreshes the
 * bell, and a tap on one opens where it leads: a team here in the app,
 * duels, the rest on the site (as the notification list does).
 */
export function usePush() {
  const enable = useEnablePush();
  const dispatch = useAppDispatch();
  const follow = useFollow();
  const handled = useRef<string | null>(null);
  const last = Notifications.useLastNotificationResponse();

  useEffect(() => {
    void enable(false);
  }, [enable]);

  useEffect(() => {
    const received = Notifications.addNotificationReceivedListener(() => {
      dispatch(api.util.invalidateTags(['NotificationCount', 'Notifications']));
    });
    return () => received.remove();
  }, [dispatch]);

  // The tap that opened the app, or one while it's open.
  useEffect(() => {
    if (!last || last.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const id = last.notification.request.identifier;
    if (handled.current === id) return;
    handled.current = id;
    const data = last.notification.request.content.data as { path?: unknown } | undefined;
    const path = typeof data?.path === 'string' ? data.path : null;
    if (!path) return;
    follow(path);
  }, [last, follow]);
}

/** Mounted while signed in: usePush's work, nothing drawn. */
export function PushHost() {
  usePush();
  return null;
}
