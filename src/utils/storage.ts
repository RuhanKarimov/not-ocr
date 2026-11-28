// Mobil: küçük ayarlar SQLite anahtar-değer deposunda (senkron; uygulama kapanınca da kalır).
// Web'de storage.web.ts (localStorage) yüklenir; ikisi aynı dışa aktarımları sunar.
import Storage from 'expo-sqlite/kv-store';

export function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = Storage.getItemSync(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

export function saveJSON(key: string, value: unknown): void {
  try {
    Storage.setItemSync(key, JSON.stringify(value));
  } catch {
    // yoksay
  }
}
