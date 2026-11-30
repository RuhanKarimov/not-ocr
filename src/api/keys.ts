// Kullanıcının kendi API anahtarları (Ayarlar'dan girilir). Anahtar varsa ilgili işlem sunucusuz,
// doğrudan sağlayıcıya gider (bkz. direct.ts); yoksa sunucu kullanılır.
import { readRaw, writeRaw } from './keyStore';

export interface ApiKeys {
  /** Claude: kelime anlamı + konuşmacılara bölme */
  anthropic?: string;
  /** Deepgram: seslendirme */
  deepgram?: string;
  /** Google Vision: el yazısı / bulut OCR (isteğe bağlı) */
  vision?: string;
}

let cache: Promise<ApiKeys> | null = null;

export function loadKeys(): Promise<ApiKeys> {
  cache ??= readRaw()
    .then((raw) => (raw ? (JSON.parse(raw) as ApiKeys) : {}))
    .catch(() => ({}));
  return cache;
}

export async function saveKeys(keys: ApiKeys): Promise<void> {
  // boşlukları temizle, boş alanları saklama
  const clean: ApiKeys = {};
  for (const k of ['anthropic', 'deepgram', 'vision'] as const) {
    const v = keys[k]?.trim();
    if (v) clean[k] = v;
  }
  await writeRaw(Object.keys(clean).length ? JSON.stringify(clean) : null);
  cache = Promise.resolve(clean);
}

export const hasAnyKey = (k: ApiKeys) => !!(k.anthropic || k.deepgram || k.vision);
