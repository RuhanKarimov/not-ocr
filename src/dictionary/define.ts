// Kelime anlamı: Claude Haiku, kelimenin geçtiği cümle bağlamında, İngilizce açıklama üretir.
// Sonuçlar (kelime + cümle) anahtarıyla önbelleğe alınır; aynı istek tekrar atılmaz.
// NOT: Anahtar şimdilik istemcide (dangerouslyAllowBrowser). 7. adımda backend'e taşınacak.
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';
import { loadJSON, saveJSON } from '../utils/storage';

const MODEL = 'claude-haiku-5-5';
const CACHE_KEY = 'notocr.definitions';
const CACHE_MAX = 1000;

const WordInfoSchema = z.object({
  lemma: z.string(),
  part_of_speech: z.string(),
  definition: z.string(),
  example: z.string(),
});
export type WordInfo = z.infer<typeof WordInfoSchema>;

const SYSTEM = `You are a dictionary for intermediate learners of English.
Given a word and the sentence it appears in, explain the meaning the word has in THAT sentence.
- lemma: dictionary form of the word (e.g. "running" -> "run")
- part_of_speech: noun, verb, adjective, adverb, preposition, etc., as used in the sentence
- definition: one short sentence in simple English (max ~20 words); do not use the word itself
- example: a new, natural example sentence using the word with the same meaning
Write everything in English. If the sentence has OCR errors, use your best guess of the intended text.`;

let cache: Record<string, WordInfo> = loadJSON(CACHE_KEY, {});
const inflight = new Map<string, Promise<WordInfo>>();

let client: Anthropic | null = null;
let clientKey = '';
function getClient(apiKey: string): Anthropic {
  if (!client || clientKey !== apiKey) {
    client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
    clientKey = apiKey;
  }
  return client;
}

const cacheKey = (word: string, sentence: string) =>
  `${word.toLowerCase()}|${sentence.replace(/\s+/g, ' ').trim()}`;

export function getCachedDefinition(word: string, sentence: string): WordInfo | undefined {
  return cache[cacheKey(word, sentence)];
}

export async function defineWord(word: string, sentence: string, apiKey: string): Promise<WordInfo> {
  const key = cacheKey(word, sentence);
  if (cache[key]) return cache[key];
  const pending = inflight.get(key);
  if (pending) return pending;
  if (!apiKey.trim()) throw new Error('Anthropic API anahtarı girilmedi (Ayarlar).');

  const p = (async () => {
    try {
      const res = await getClient(apiKey.trim()).messages.parse({
        model: MODEL,
        max_tokens: 1024,
        thinking: { type: 'disabled' },
        output_config: { effort: 'low', format: zodOutputFormat(WordInfoSchema) },
        system: SYSTEM,
        messages: [{ role: 'user', content: `Word: ${word}\nSentence: ${sentence}` }],
      });
      if (res.stop_reason === 'refusal') throw new Error('Model bu isteği yanıtlamadı.');
      if (!res.parsed_output) throw new Error('Yanıt okunamadı, tekrar dene.');
      cache[key] = res.parsed_output;
      const keys = Object.keys(cache);
      if (keys.length > CACHE_MAX) {
        for (const k of keys.slice(0, keys.length - CACHE_MAX)) delete cache[k];
      }
      saveJSON(CACHE_KEY, cache);
      return res.parsed_output;
    } catch (e) {
      if (e instanceof Anthropic.AuthenticationError) throw new Error('Anthropic API anahtarı geçersiz.');
      if (e instanceof Anthropic.RateLimitError) throw new Error('Çok fazla istek, biraz sonra tekrar dene.');
      if (e instanceof Anthropic.APIConnectionError) throw new Error('Bağlantı hatası (internet?).');
      if (e instanceof Anthropic.APIError) throw new Error(`API hatası ${e.status}: ${e.message}`);
      throw e;
    } finally {
      inflight.delete(key);
    }
  })();
  inflight.set(key, p);
  return p;
}
