// Seslendirme için sunucu çağrıları: sayfayı konuşmacılara bölme (Claude) ve parça seslendirme (Gemini).
import { apiPost } from '../api/client';
import type { CastMember, ScriptSegment } from '../library/model';
import { loadSettings } from '../settings';

/** Metin özeti (önbellek anahtarı): iki farklı 32 bit hash + uzunluk */
export function textHash(s: string): string {
  let a = 5381;
  let b = 52711;
  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i);
    a = ((a << 5) + a + ch) | 0;
    b = ((b << 5) + b) ^ ch;
    b |= 0;
  }
  return `${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}${s.length.toString(36)}`;
}

const MAX_CHUNK = 1400; // sunucu sınırı 1500

/** Uzun parçaları cümle sınırlarından böler (konuşmacı aynı kalır) */
function chunk(seg: ScriptSegment): ScriptSegment[] {
  if (seg.text.length <= MAX_CHUNK) return [seg];
  const out: ScriptSegment[] = [];
  let cur = '';
  for (const sentence of seg.text.match(/[^.!?]+[.!?]*\s*/g) ?? [seg.text]) {
    if (cur && cur.length + sentence.length > MAX_CHUNK) {
      out.push({ ...seg, text: cur.trim() });
      cur = '';
    }
    cur += sentence;
    while (cur.length > MAX_CHUNK) {
      out.push({ ...seg, text: cur.slice(0, MAX_CHUNK) });
      cur = cur.slice(MAX_CHUNK);
    }
  }
  if (cur.trim()) out.push({ ...seg, text: cur.trim() });
  return out;
}

export async function fetchScript(text: string, cast: CastMember[]): Promise<ScriptSegment[]> {
  const known = cast.map((m) => ({ name: m.name, gender: m.gender }));
  const { segments } = await apiPost<{ segments: ScriptSegment[] }>(loadSettings().apiUrl, '/api/script', {
    text: text.slice(0, 8000),
    known,
  });
  return mergeRuns(segments).flatMap(chunk);
}

/** Aynı konuşmacının art arda parçalarını birleştir: daha az ses isteği (ücretsiz katman dakikada 3) */
function mergeRuns(segs: ScriptSegment[]): ScriptSegment[] {
  const out: ScriptSegment[] = [];
  for (const s of segs) {
    const last = out[out.length - 1];
    if (last && last.speaker.toLowerCase() === s.speaker.toLowerCase() && last.text.length + s.text.length < MAX_CHUNK)
      out[out.length - 1] = { ...last, text: `${last.text}\n${s.text}` };
    else out.push(s);
  }
  return out;
}

/** Bekleme bildirimi: Gemini ücretsiz katmanı dakikada 3 istekle sınırlı */
let onWait: ((waiting: boolean) => void) | null = null;
export function setWaitListener(fn: typeof onWait) {
  onWait = fn;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Sınıra takılırsa (429) bekleyip yeniden dener; diğer hatalar hemen iletilir */
export async function fetchSpeech(text: string, voice: string): Promise<string> {
  for (let attempt = 1; ; attempt++) {
    try {
      const { audio } = await apiPost<{ audio: string }>(loadSettings().apiUrl, '/api/tts', { text, voice });
      onWait?.(false);
      return audio;
    } catch (e: any) {
      // günlük sınır (saatlerce beklemek gerekir) ya da başka hata: hemen bildir
      if (e?.status !== 429 || attempt >= 6 || (e.retryAfter ?? 0) > 120) {
        onWait?.(false);
        throw e;
      }
      onWait?.(true);
      // Gemini'nin söylediği süre (+ biraz pay; aynı anda bekleyen istekler çakışmasın), yoksa ~15 sn
      const secs = typeof e.retryAfter === 'number' ? e.retryAfter + 1 : 13;
      await sleep(secs * 1000 + Math.random() * 2000);
    }
  }
}
