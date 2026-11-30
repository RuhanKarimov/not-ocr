// Not OCR API (Cloudflare Worker)
//   GET  /api/health  -> hangi bulut özellikleri açık (anahtar sunucuda tanımlı mı)
//   POST /api/vision  {image: base64 JPEG, lang} -> {text, confidence}
//   POST /api/define  {word, sentence, known?}   -> {lemma, part_of_speech, definition, example, same_as}
//                     known: sözlükte kayıtlı anlamlar; same_as hangisiyle aynı (1..n) ya da 0 (yeni)
//   POST /api/script  {text, known?}              -> {segments: [{speaker, gender, text}]}  (Claude Haiku)
//   POST /api/notes   {images[], course, day, quality} -> {title, sections[{heading, body}]} (ders fotoğraflarından not)
//   POST /api/tts     {text, voice}               -> {audio: base64 WAV, mime}             (Deepgram ya da Gemini)
// Genel amaçlı proxy DEĞİL: sadece bu sabit işlemleri yapar, girdileri sınırlar.
// İşin kendisi shared/ içinde: uygulama, kullanıcı kendi anahtarını girerse aynı kodu doğrudan çalıştırır
import { defineWord } from '../../shared/define';
import { HttpError } from '../../shared/errors';
import { VOICES, splitScript, synthesize } from '../../shared/speech';
import { recognizeGoogle, type LangCode } from '../../shared/vision';
import { MAX_NOTE_PHOTOS, lectureNotes, type NotesQuality } from '../../shared/notes';

export interface Env {
  ALLOWED_ORIGINS: string;
  GOOGLE_VISION_API_KEY?: string;
  ANTHROPIC_API_KEY?: string;
  GEMINI_API_KEY?: string;
  DEEPGRAM_API_KEY?: string;
  RATE_LIMITER?: RateLimit;
}

const MAX_IMAGE_B64 = 8 * 1024 * 1024; // ~6 MB görsel
const LANGS: LangCode[] = ['eng', 'tur', 'eng+tur'];

function corsHeaders(req: Request, env: Env): Record<string, string> {
  const origin = req.headers.get('Origin');
  const allowed = env.ALLOWED_ORIGINS.split(',').map((s) => s.trim());
  if (!origin || !allowed.includes(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

const json = (data: unknown, status: number, headers: Record<string, string>) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers },
  });

async function readJson(req: Request, maxBytes: number): Promise<any> {
  const len = Number(req.headers.get('Content-Length') ?? 0);
  if (len > maxBytes) throw new HttpError(413, 'İstek çok büyük.');
  const body = await req.text();
  if (body.length > maxBytes) throw new HttpError(413, 'İstek çok büyük.');
  try {
    return JSON.parse(body);
  } catch {
    throw new HttpError(400, 'Geçersiz JSON.');
  }
}

const str = (v: unknown, name: string, max: number): string => {
  if (typeof v !== 'string' || !v.trim()) throw new HttpError(400, `${name} eksik.`);
  if (v.length > max) throw new HttpError(400, `${name} çok uzun.`);
  return v.trim();
};

async function handle(req: Request, env: Env, path: string): Promise<unknown> {
  if (path === '/api/health' && req.method === 'GET') {
    return {
      vision: !!env.GOOGLE_VISION_API_KEY,
      define: !!env.ANTHROPIC_API_KEY,
      // seslendirme: bölme Claude, ses Gemini
      tts: !!env.ANTHROPIC_API_KEY && !!(env.DEEPGRAM_API_KEY || env.GEMINI_API_KEY),
    };
  }
  if (req.method !== 'POST') throw new HttpError(404, 'Bulunamadı.');

  // Tarayıcıdan geliyorsa izinli adres olmalı (mobil uygulama Origin göndermez)
  const origin = req.headers.get('Origin');
  if (origin && !Object.keys(corsHeaders(req, env)).length) {
    throw new HttpError(403, 'Bu adresten istek kabul edilmiyor.');
  }
  if (env.RATE_LIMITER) {
    const ip = req.headers.get('CF-Connecting-IP') ?? 'local';
    const { success } = await env.RATE_LIMITER.limit({ key: ip });
    if (!success) throw new HttpError(429, 'Çok fazla istek, biraz sonra tekrar dene.');
  }

  if (path === '/api/define') {
    if (!env.ANTHROPIC_API_KEY) throw new HttpError(503, 'Kelime anlamı sunucuda yapılandırılmamış.');
    const body = await readJson(req, 8192);
    const word = str(body.word, 'word', 64);
    const sentence = str(body.sentence, 'sentence', 500);
    // sözlükte kayıtlı anlamlar (en fazla 8, her biri kısa): yeni anlam mı, aynısı mı?
    const known: string[] = Array.isArray(body.known)
      ? body.known
          .filter((d: unknown): d is string => typeof d === 'string' && !!d.trim())
          .slice(0, 8)
          .map((d: string) => d.trim().slice(0, 300))
      : [];
    return defineWord(word, sentence, known, env.ANTHROPIC_API_KEY);
  }

  if (path === '/api/script') {
    if (!env.ANTHROPIC_API_KEY) throw new HttpError(503, 'Seslendirme sunucuda yapılandırılmamış.');
    const body = await readJson(req, 16384);
    const text = str(body.text, 'text', 8000);
    const known = Array.isArray(body.known)
      ? body.known
          .filter((k: any) => k && typeof k.name === 'string' && k.name.trim())
          .slice(0, 30)
          .map((k: any) => ({
            name: String(k.name).trim().slice(0, 40),
            gender: ['male', 'female'].includes(k.gender) ? k.gender : 'unknown',
          }))
      : [];
    return { segments: await splitScript(text, known, env.ANTHROPIC_API_KEY) };
  }

  if (path === '/api/tts') {
    const body = await readJson(req, 4096);
    const text = str(body.text, 'text', 1500);
    const voice = str(body.voice, 'voice', 20);
    if (!(VOICES as readonly string[]).includes(voice)) throw new HttpError(400, 'Bilinmeyen ses.');
    return synthesize(text, voice, { deepgram: env.DEEPGRAM_API_KEY, gemini: env.GEMINI_API_KEY });
  }

  if (path === '/api/notes') {
    if (!env.ANTHROPIC_API_KEY) throw new HttpError(503, 'Ders notu sunucuda yapılandırılmamış.');
    const body = await readJson(req, (MAX_NOTE_PHOTOS + 1) * 1_500_000);
    const images: string[] = Array.isArray(body.images)
      ? body.images.filter((x: unknown): x is string => typeof x === 'string' && x.length < 1_500_000).slice(0, MAX_NOTE_PHOTOS)
      : [];
    if (!images.length) throw new HttpError(400, 'Fotoğraf yok.');
    const quality: NotesQuality = body.quality === 'cheap' ? 'cheap' : 'best';
    return lectureNotes(images, str(body.course, 'course', 120), str(body.day, 'day', 120), env.ANTHROPIC_API_KEY, quality);
  }

  if (path === '/api/vision') {
    if (!env.GOOGLE_VISION_API_KEY) throw new HttpError(503, 'Google Vision sunucuda yapılandırılmamış.');
    const body = await readJson(req, MAX_IMAGE_B64 + 1024);
    const image = str(body.image, 'image', MAX_IMAGE_B64);
    const lang: LangCode = LANGS.includes(body.lang) ? body.lang : 'eng';
    return recognizeGoogle(image, lang, env.GOOGLE_VISION_API_KEY);
  }

  throw new HttpError(404, 'Bulunamadı.');
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const cors = corsHeaders(req, env);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    try {
      const data = await handle(req, env, new URL(req.url).pathname);
      return json(data, 200, cors);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message, retry_after: e.retryAfter }, e.status, cors);
      console.error('Beklenmeyen hata', e);
      return json({ error: 'Sunucu hatası.' }, 500, cors);
    }
  },
} satisfies ExportedHandler<Env>;
