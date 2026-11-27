// Kelime anlamı: backend (/api/define, Claude Haiku) kelimenin geçtiği cümle bağlamında
// İngilizce açıklama üretir. Sonuçlar (kelime + cümle) anahtarıyla önbelleğe alınır.
import { apiPost } from '../api/client';
import { loadJSON, saveJSON } from '../utils/storage';

const CACHE_KEY = 'notocr.definitions';
const CACHE_MAX = 1000;

export interface WordInfo {
  lemma: string;
  part_of_speech: string;
  definition: string;
  example: string;
  /** known listesindeki hangi anlamla aynı (1'den başlar), 0 = yeni anlam */
  same_as?: number;
}

let cache: Record<string, WordInfo> = loadJSON(CACHE_KEY, {});
const inflight = new Map<string, Promise<WordInfo>>();

// known (sözlükteki anlamlar) değişince sonuç da değişebilir: anahtara dahil
const cacheKey = (word: string, sentence: string, known: string[]) =>
  `${word.toLowerCase()}|${sentence.replace(/\s+/g, ' ').trim()}|${known.join('¦')}`;

export function getCachedDefinition(word: string, sentence: string, known: string[] = []): WordInfo | undefined {
  return cache[cacheKey(word, sentence, known)];
}

/** known: sözlükte bu kelime için kayıtlı tanımlar (sırayla); sunucu same_as ile hangisi olduğunu söyler */
export async function defineWord(
  word: string,
  sentence: string,
  apiUrl?: string,
  known: string[] = []
): Promise<WordInfo> {
  const key = cacheKey(word, sentence, known);
  if (cache[key]) return cache[key];
  const pending = inflight.get(key);
  if (pending) return pending;

  const p = (async () => {
    try {
      const info = await apiPost<WordInfo>(apiUrl, '/api/define', { word, sentence, known });
      cache[key] = info;
      const keys = Object.keys(cache);
      if (keys.length > CACHE_MAX) {
        for (const k of keys.slice(0, keys.length - CACHE_MAX)) delete cache[k];
      }
      saveJSON(CACHE_KEY, cache);
      return info;
    } finally {
      inflight.delete(key);
    }
  })();
  inflight.set(key, p);
  return p;
}
