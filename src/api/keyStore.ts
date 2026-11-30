// Telefonda API anahtarları: Android Keystore ile şifreli (expo-secure-store)
import * as SecureStore from 'expo-secure-store';

const KEY = 'notocr.apikeys';

export const readRaw = (): Promise<string | null> => SecureStore.getItemAsync(KEY);

export async function writeRaw(v: string | null): Promise<void> {
  if (v == null) await SecureStore.deleteItemAsync(KEY);
  else await SecureStore.setItemAsync(KEY, v);
}
