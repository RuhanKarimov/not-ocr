// Kelime anlamı: Claude Haiku, kelimenin geçtiği cümle bağlamında İngilizce açıklama üretir.
import { z } from 'zod';
import { claudeJson } from './claude';

const WordInfoSchema = z.object({
  lemma: z.string(),
  part_of_speech: z.string(),
  definition: z.string(),
  example: z.string(),
  /** Öğrencinin kayıtlı anlamlarından hangisiyle aynı (1'den başlar), hiçbiri değilse 0 */
  same_as: z.number().int(),
});
export type WordInfo = z.infer<typeof WordInfoSchema>;

const str = { type: 'string' };
const WORD_INFO_JSON = {
  type: 'object',
  properties: { lemma: str, part_of_speech: str, definition: str, example: str, same_as: { type: 'integer' } },
  required: ['lemma', 'part_of_speech', 'definition', 'example', 'same_as'],
  additionalProperties: false,
};

const SYSTEM = `You are a dictionary for intermediate learners of English.
Given a word and the sentence it appears in, explain the meaning the word has in THAT sentence.
- lemma: dictionary form of the word (e.g. "running" -> "run")
- part_of_speech: noun, verb, adjective, adverb, preposition, etc., as used in the sentence
- definition: one short sentence in simple English (max ~20 words); do not use the word itself
- example: a new, natural example sentence using the word with the same meaning
- same_as: the learner may list meanings of this word they already saved. If the meaning in THIS
  sentence is essentially the same as one of them, give its number (1, 2, ...). If it is a
  different meaning, or no meanings are listed, give 0.
Write everything in English. If the sentence has OCR errors, use your best guess of the intended text.`;

export async function defineWord(
  word: string,
  sentence: string,
  known: string[],
  apiKey: string
): Promise<WordInfo> {
  const knownText = known.length
    ? `\nSaved meanings:\n${known.map((d, i) => `${i + 1}) ${d}`).join('\n')}`
    : '\nSaved meanings: none';
  const out = await claudeJson(apiKey, {
    system: SYSTEM,
    user: `Word: ${word}\nSentence: ${sentence}${knownText}`,
    schema: WORD_INFO_JSON,
    parse: WordInfoSchema,
    maxTokens: 1024,
  });
  // listede olmayan bir numara gelirse "yeni anlam" say
  if (!Number.isInteger(out.same_as) || out.same_as < 0 || out.same_as > known.length) out.same_as = 0;
  return out;
}
