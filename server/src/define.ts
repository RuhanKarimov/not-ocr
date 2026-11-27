// Kelime anlamı: Claude Haiku, kelimenin geçtiği cümle bağlamında İngilizce açıklama üretir.
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';
import { HttpError } from './http';

const MODEL = 'claude-haiku-5-5';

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

let client: Anthropic | null = null;

export async function defineWord(word: string, sentence: string, apiKey: string): Promise<WordInfo> {
  client ??= new Anthropic({ apiKey });
  try {
    const res = await client.messages.parse({
      model: MODEL,
      max_tokens: 1024,
      thinking: { type: 'disabled' },
      output_config: { effort: 'low', format: zodOutputFormat(WordInfoSchema) },
      system: SYSTEM,
      messages: [{ role: 'user', content: `Word: ${word}\nSentence: ${sentence}` }],
    });
    if (res.stop_reason === 'refusal') throw new HttpError(422, 'Model bu isteği yanıtlamadı.');
    if (!res.parsed_output) throw new HttpError(502, 'Yanıt okunamadı, tekrar dene.');
    return res.parsed_output;
  } catch (e) {
    if (e instanceof HttpError) throw e;
    // Ayrıntılar sunucu kaydında; istemciye anahtar/hesap bilgisi sızdırma
    if (e instanceof Anthropic.AuthenticationError) {
      console.error('Anthropic anahtarı geçersiz');
      throw new HttpError(503, 'Sunucudaki Anthropic anahtarı geçersiz.');
    }
    if (e instanceof Anthropic.RateLimitError) throw new HttpError(429, 'Çok fazla istek, biraz sonra tekrar dene.');
    if (e instanceof Anthropic.APIError) {
      console.error('Anthropic API hatası', e.status, e.message);
      throw new HttpError(502, `Anthropic API hatası (${e.status ?? '?'}).`);
    }
    throw e;
  }
}
