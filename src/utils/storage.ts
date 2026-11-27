import { Platform } from 'react-native';

// Web: localStorage. Mobil: şimdilik bellek içi (mobil sürümde AsyncStorage'a geçilecek).
const mem: Record<string, string> = {};

export function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw =
      Platform.OS === 'web' ? window.localStorage.getItem(key) : mem[key] ?? null;
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

export function saveJSON(key: string, value: unknown): void {
  try {
    const raw = JSON.stringify(value);
    if (Platform.OS === 'web') window.localStorage.setItem(key, raw);
    else mem[key] = raw;
  } catch {
    // yoksay
  }
}
