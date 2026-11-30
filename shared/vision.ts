// Google Cloud Vision - DOCUMENT_TEXT_DETECTION (yoğun metin ve el yazısı için en iyi mod).
import { HttpError } from './errors';

export type LangCode = 'eng' | 'tur' | 'eng+tur';

const LANG_HINTS: Record<LangCode, string[]> = {
  eng: ['en'],
  tur: ['tr'],
  'eng+tur': ['en', 'tr'],
};

export async function recognizeGoogle(
  base64: string,
  lang: LangCode,
  apiKey: string
): Promise<{ text: string; confidence?: number }> {
  const res = await fetch(
    `https://vision.googleapis.com/v1/images:annotate?key=${encodeURIComponent(apiKey)}`,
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
  if (!res.ok) {
    console.warn('Google Vision hatası', res.status, json?.error?.message);
    throw new HttpError(502, `Google Vision hatası (${res.status}).`);
  }

  const r = json?.responses?.[0];
  if (r?.error) throw new HttpError(422, `Google Vision: ${r.error.message}`);

  const text: string = r?.fullTextAnnotation?.text ?? '';
  const pages: any[] = r?.fullTextAnnotation?.pages ?? [];
  const confs = pages.map((p) => p.confidence).filter((c) => typeof c === 'number');
  const confidence = confs.length
    ? (confs.reduce((a: number, b: number) => a + b, 0) / confs.length) * 100
    : undefined;
  return { text, confidence };
}
