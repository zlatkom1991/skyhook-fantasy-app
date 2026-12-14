import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// This phone's Expo token as last sent (to take it back on sign out).
const TOKEN_KEY = 'push_token';

// Shown while the app is open too, as a banner.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export type PushState = 'granted' | 'denied' | 'undetermined';

/** Push can work here: a real phone and an EAS project (not yet in Expo Go without one). */
export function pushAvailable(): boolean {
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  return Device.isDevice && Boolean(projectId);
}

export async function pushState(): Promise<PushState> {
  const { status } = await Notifications.getPermissionsAsync();
  return status === 'granted' ? 'granted' : status === 'denied' ? 'denied' : 'undetermined';
}

/**
 * The phone's Expo push token: asking for permission first when `ask`
 * (else only if it was given). Null without permission, on a simulator
 * that can't have one, or without an EAS project (app.json's
 * extra.eas.projectId, set by `eas init`).
 */
export async function pushToken(ask: boolean): Promise<string | null> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'SkyHook',
      importance: AndroidImportance.HIGH,
    });
  }
  let state = await pushState();
  if (state === 'undetermined' && ask) {
    const { status } = await Notifications.requestPermissionsAsync();
    state = status === 'granted' ? 'granted' : 'denied';
  }
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (state !== 'granted' || !projectId || !Device.isDevice) return null;
  try {
    return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  } catch {
    return null;
  }
}

export const savedPushToken = () => SecureStore.getItemAsync(TOKEN_KEY).catch(() => null);
export const savePushToken = (token: string | null) =>
  (token ? SecureStore.setItemAsync(TOKEN_KEY, token) : SecureStore.deleteItemAsync(TOKEN_KEY)).catch(() => {});
