// Backend (server/, Cloudflare Worker) istemcisi. API anahtarları sunucuda durur, burada yok.
import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Geliştirmede telefondan bilgisayardaki sunucuya ulaşmak için: Expo'nun bağlandığı bilgisayar
 * adresi (ör. 192.168.0.54:8081) → http://192.168.0.54:8787. Web'de ve bulunamazsa localhost.
 */
function devHost(): string {
  if (Platform.OS === 'web') return 'localhost';
  const hostUri = Constants.expoConfig?.hostUri ?? '';
  const host = hostUri.split(':')[0];
  return host || 'localhost';
}

/** Ayarda adres yoksa: EXPO_PUBLIC_API_URL, o da yoksa geliştirme bilgisayarı */
export const DEFAULT_API_URL = process.env.EXPO_PUBLIC_API_URL || `http://${devHost()}:8787`;

export const apiBase = (url?: string) => (url?.trim() || DEFAULT_API_URL).replace(/\/+$/, '');

export interface Capabilities {
  /** Sunucuya ulaşılabildi mi */
  online: boolean;
  /** Google Vision anahtarı sunucuda tanımlı */
  vision: boolean;
  /** Anthropic anahtarı sunucuda tanımlı (kelime anlamı) */
  define: boolean;
  /** Seslendirme (Anthropic + Gemini anahtarları) */
  tts: boolean;
}

export async function apiPost<T>(url: string | undefined, path: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(apiBase(url) + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('Sunucuya ulaşılamadı (backend çalışıyor mu?).');
  }
  let data: any = null;
  try {
    data = await res.json();
  } catch {
    // JSON olmayan cevap
  }
  if (!res.ok)
    throw Object.assign(new Error(data?.error || `Sunucu hatası (${res.status}).`), {
      status: res.status,
      retryAfter: typeof data?.retry_after === 'number' ? data.retry_after : undefined,
    });
  return data as T;
}

// Yetenekler adres başına önbellekte; sunucuya ulaşılamazsa 15 sn sonra tekrar denenir
const capsCache = new Map<string, { at: number; p: Promise<Capabilities> }>();

export function getCapabilities(url?: string): Promise<Capabilities> {
  const base = apiBase(url);
  const hit = capsCache.get(base);
  if (hit && Date.now() - hit.at < 15000) return hit.p;
  const p = fetch(base + '/api/health')
    .then((r) => (r.ok ? r.json() : Promise.reject()))
    .then((j: any) => {
      const caps = { online: true, vision: !!j.vision, define: !!j.define, tts: !!j.tts };
      capsCache.set(base, { at: Infinity, p: Promise.resolve(caps) }); // başarılıysa kalıcı
      return caps;
    })
    .catch(() => ({ online: false, vision: false, define: false, tts: false }));
  capsCache.set(base, { at: Date.now(), p });
  return p;
}

/** Ayar değişince (adres) önbelleği temizlemek için */
export function resetCapabilities() {
  capsCache.clear();
}
