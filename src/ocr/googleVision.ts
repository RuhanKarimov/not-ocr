// Google Cloud Vision - DOCUMENT_TEXT_DETECTION (yoğun metin ve el yazısı için en iyi mod).
// Web ve mobilde aynı şekilde çalışır (sadece fetch).
import type { LangCode, OcrResult } from './types';

const LANG_HINTS: Record<LangCode, string[]> = {
  eng: ['en'],
  tur: ['tr'],
  'eng+tur': ['en', 'tr'],
};

export async function recognizeGoogle(
  base64: string,
  apiKey: string,
  lang: LangCode
): Promise<OcrResult> {
  if (!apiKey.trim()) throw new Error('Google Vision API anahtarı girilmedi');

  const res = await fetch(
    `https://vision.googleapis.com/v1/images:annotate?key=${encodeURIComponent(apiKey.trim())}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requests: [
          {
            image: { content: base64 },
            features: [{ type: 'DOCUMENT_TEXT_DETECTION' }],
            imageContext: { languageHints: LANG_HINTS[lang] },
          },
        ],
      }),
    }
  );

  let json: any = null;
  try {
    json = await res.json();
  } catch {
    // boş / JSON olmayan cevap
  }
  if (!res.ok) throw new Error(json?.error?.message || `Google Vision HTTP ${res.status}`);

  const r = json?.responses?.[0];
  if (r?.error) throw new Error(r.error.message);

  const text: string = r?.fullTextAnnotation?.text ?? '';
  const pages: any[] = r?.fullTextAnnotation?.pages ?? [];
  const confs = pages.map((p) => p.confidence).filter((c) => typeof c === 'number');
  const confidence = confs.length
    ? (confs.reduce((a: number, b: number) => a + b, 0) / confs.length) * 100
    : undefined;

  return { text, confidence };
}
