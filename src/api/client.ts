// Backend (server/, Cloudflare Worker) istemcisi. API anahtarları sunucuda durur, burada yok.

/** Ayarda adres yoksa: EXPO_PUBLIC_API_URL, o da yoksa yerel geliştirme adresi */
export const DEFAULT_API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8787';

export const apiBase = (url?: string) => (url?.trim() || DEFAULT_API_URL).replace(/\/+$/, '');

export interface Capabilities {
  /** Sunucuya ulaşılabildi mi */
  online: boolean;
  /** Google Vision anahtarı sunucuda tanımlı */
  vision: boolean;
  /** Anthropic anahtarı sunucuda tanımlı (kelime anlamı) */
  define: boolean;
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
  if (!res.ok) throw new Error(data?.error || `Sunucu hatası (${res.status}).`);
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
      const caps = { online: true, vision: !!j.vision, define: !!j.define };
      capsCache.set(base, { at: Infinity, p: Promise.resolve(caps) }); // başarılıysa kalıcı
      return caps;
    })
    .catch(() => ({ online: false, vision: false, define: false }));
  capsCache.set(base, { at: Date.now(), p });
  return p;
}

/** Ayar değişince (adres) önbelleği temizlemek için */
export function resetCapabilities() {
  capsCache.clear();
}
