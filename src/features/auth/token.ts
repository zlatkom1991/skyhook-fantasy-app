import * as SecureStore from 'expo-secure-store';

// The API token, kept in the device's keychain / keystore.
const KEY = 'skyhook-token';

export async function readToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(KEY);
  } catch {
    return null;
  }
}

export async function saveToken(token: string | null): Promise<void> {
  try {
    if (token === null) await SecureStore.deleteItemAsync(KEY);
    else await SecureStore.setItemAsync(KEY, token);
  } catch {
    // Not kept: the app asks to sign in again next time.
  }
}
