// Seslendirme:
//   splitScript: Claude Haiku metni anlatıcı + karakter repliklerine böler, konuşanın cinsiyetini bağlamdan çıkarır.
//   synthesize:  tek bir parçayı seçilen sesle okur, WAV döndürür. Deepgram anahtarı varsa Deepgram Aura-2,
//                yoksa Gemini TTS. Ses kimlikleri (Puck, Kore…) sabit; Deepgram'da karşılık gelen sese eşlenir.
import { z } from 'zod';
import { claudeJson } from './claude';
import { HttpError } from './errors';

const TTS_MODEL = 'gemini-3.8-flash-lite-tts';
const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';

/** İzinli ses yuvaları (4 erkek + 4 kadın). src/speech/voices.ts ile aynı liste. */
export const VOICES = ['Puck', 'Charon', 'Fenrir', 'Orus', 'Kore', 'Leda', 'Aoede', 'Sulafat'] as const;

const DEEPGRAM_URL = 'https://api.deepgram.com/v1/speak';
/** Ses yuvası → Deepgram Aura-2 sesi (aynı cinsiyet, benzer karakter) */
const DEEPGRAM_VOICE: Record<(typeof VOICES)[number], string> = {
  Puck: 'aura-2-apollo-en',
  Charon: 'aura-2-atlas-en',
  Fenrir: 'aura-2-orion-en',
  Orus: 'aura-2-zeus-en',
  Kore: 'aura-2-athena-en',
  Leda: 'aura-2-luna-en',
  Aoede: 'aura-2-thalia-en',
  Sulafat: 'aura-2-helena-en',
};

const SegmentSchema = z.object({
  /** "Narrator" ya da karakter adı */
  speaker: z.string(),
  gender: z.enum(['male', 'female', 'unknown']),
  text: z.string(),
});
const ScriptSchema = z.object({ segments: z.array(SegmentSchema) });
export type Segment = z.infer<typeof SegmentSchema>;

const SCRIPT_JSON = {
  type: 'object',
  properties: {
    segments: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          speaker: { type: 'string' },
          gender: { type: 'string', enum: ['male', 'female', 'unknown'] },
          text: { type: 'string' },
        },
        required: ['speaker', 'gender', 'text'],
        additionalProperties: false,
      },
    },
  },
  required: ['segments'],
  additionalProperties: false,
};

const SYSTEM = `You prepare study notes (often English dialogues for language learners) for text-to-speech.
Split the text into consecutive segments, in the original order, each read by ONE voice:
- Spoken lines of a character -> speaker = that character's name (or label like "A", "B", "Waiter").
- Everything else (titles, narration, instructions, "A said:" style attributions) -> speaker = "Narrator".
Identify who says each line from context: labels ("Tom:", "A:"), attribution lines before the line
("John asked:", "A bunu dedi:"), turn-taking in a dialogue, names used in the replies.
gender: use explicit markers first (e.g. "(erkek)", "(kız)", "(kadın)", "(male)", "(female)", "boy", "girl"),
then names, titles (Mr/Mrs/Ms), pronouns (he/she) and context. Use "unknown" only if there is no clue.
Narrator gender is "unknown".
text: copy the words verbatim. Only remove things that should not be read aloud: speaker labels ("Tom:"),
leading dialogue dashes/bullets, and gender/role annotations in parentheses. Do not translate, fix or add words.
If a character was already identified on earlier pages (listed under "Known characters"), reuse exactly
that name and gender for the same person. Keep segments under ~800 characters (split long narration).`;

export async function splitScript(
  text: string,
  known: { name: string; gender: string }[],
  apiKey: string
): Promise<Segment[]> {
  const knownText = known.length
    ? `Known characters: ${known.map((k) => `${k.name} (${k.gender})`).join(', ')}`
    : 'Known characters: none';
  const out = await claudeJson(apiKey, {
    system: SYSTEM,
    user: `${knownText}\n\nText:\n${text}`,
    schema: SCRIPT_JSON,
    parse: ScriptSchema,
    maxTokens: 16000,
  });
  return out.segments
    .map((s) => ({ ...s, speaker: s.speaker.trim().slice(0, 40) || 'Narrator', text: s.text.trim() }))
    .filter((s) => s.text);
}

/** Yanıtta {type:'audio', data} parçasını bul (yanıt şekli sürümden sürüme değişebiliyor) */
function findAudio(node: any, depth = 0): { data: string; mime?: string } | undefined {
  if (!node || typeof node !== 'object' || depth > 8) return undefined;
  if (node.type === 'audio' && typeof node.data === 'string') return { data: node.data, mime: node.mime_type };
  for (const v of Array.isArray(node) ? node : Object.values(node)) {
    const hit = findAudio(v, depth + 1);
    if (hit) return hit;
  }
  return undefined;
}

export type TtsKeys = { deepgram?: string; gemini?: string };

export function synthesize(text: string, voice: string, keys: TtsKeys): Promise<{ audio: string; mime: string }> {
  if (keys.deepgram) return deepgram(text, voice, keys.deepgram);
  if (keys.gemini) return gemini(text, voice, keys.gemini);
  throw new HttpError(503, 'Sunucuda seslendirme anahtarı (Deepgram ya da Gemini) tanımlı değil.');
}

/** ArrayBuffer → base64 (büyük dosyada yığın taşmasın diye parça parça) */
function toBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

async function deepgram(text: string, voice: string, apiKey: string): Promise<{ audio: string; mime: string }> {
  const model = DEEPGRAM_VOICE[voice as (typeof VOICES)[number]] ?? DEEPGRAM_VOICE.Charon;
  const res = await fetch(`${DEEPGRAM_URL}?model=${model}&encoding=linear16&container=wav&sample_rate=24000`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Token ${apiKey}` },
    body: JSON.stringify({ text }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    console.warn('Deepgram TTS hatası', res.status, detail.slice(0, 500));
    if (res.status === 401 || res.status === 403) throw new HttpError(503, 'Deepgram anahtarı geçersiz.');
    if (res.status === 402) throw new HttpError(402, 'Deepgram bakiyesi bitti.');
    if (res.status === 429) throw new HttpError(429, 'Deepgram sınırı, biraz sonra tekrar dene.', 3);
    throw new HttpError(502, `Deepgram TTS hatası (${res.status}).`);
  }
  return { audio: toBase64(fixWavSizes(await res.arrayBuffer())), mime: 'audio/wav' };
}

/** Deepgram akış WAV'ında boyut alanları yer tutucu (0x7FFF…); oynatıcılar takılmasın diye gerçek boyutu yaz */
function fixWavSizes(buf: ArrayBuffer): ArrayBuffer {
  const v = new DataView(buf);
  const tag = (o: number) => String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3));
  if (buf.byteLength < 44 || tag(0) !== 'RIFF') return buf;
  v.setUint32(4, buf.byteLength - 8, true);
  for (let o = 12; o + 8 <= buf.byteLength; ) {
    if (tag(o) === 'data') {
      v.setUint32(o + 4, buf.byteLength - o - 8, true);
      break;
    }
    o += 8 + v.getUint32(o + 4, true);
  }
  return buf;
}

async function gemini(text: string, voice: string, apiKey: string): Promise<{ audio: string; mime: string }> {
  const res = await fetch(GEMINI_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      model: TTS_MODEL,
      input: [{ type: 'user_input', content: [{ type: 'text', text }] }],
      response_format: { type: 'audio', mime_type: 'audio/wav' },
      generation_config: { speech_config: [{ voice }] },
    }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    console.warn('Gemini TTS hatası', res.status, detail.slice(0, 500));
    if (res.status === 401 || res.status === 403) throw new HttpError(503, 'Gemini anahtarı geçersiz.');
    if (res.status === 429) {
      // "retry in 5s" ya da "retry in 15h39m24s"
      const m = /retry in (?:(\d+)h)?(?:(\d+)m)?([\d.]+)s/i.exec(detail);
      const secs = m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Math.ceil(Number(m[3])) : undefined;
      if (/per day/i.test(detail) || (secs ?? 0) > 120) {
        const hrs = secs ? ` (yaklaşık ${Math.max(1, Math.round(secs / 3600))} saat sonra yenilenir)` : '';
        throw new HttpError(
          429,
          `Gemini'nin günlük ücretsiz ses hakkı doldu${hrs}. Daha fazlası için Google AI Studio'da faturalandırmayı açman gerekir.`,
          secs
        );
      }
      throw new HttpError(429, 'Gemini kotası doldu, biraz sonra tekrar dene.', secs);
    }
    throw new HttpError(502, `Gemini TTS hatası (${res.status}).`);
  }
  const hit = findAudio(await res.json());
  if (!hit) throw new HttpError(502, 'Gemini ses döndürmedi.');
  return { audio: hit.data, mime: hit.mime ?? 'audio/wav' };
}
