// Mobil (native) cihaz içi OCR: Google ML Kit (expo-mlkit-ocr). Web'de tesseract.web.ts yüklenir.
// ML Kit yerel modül ister: Expo Go'da yoktur, geliştirme derlemesi (npx expo run:android) gerekir.
// ML Kit güven skoru vermez: confidence boş döner (Otomatik mod buna göre karar verir).
import type { LangCode, OcrResult, ProgressFn } from './types';

let mod: typeof import('expo-mlkit-ocr') | null | undefined;
function mlkit() {
  if (mod === undefined) {
    try {
      // Expo Go'da modül yok: içe aktarma hata verir, uygulama çökmesin
      mod = require('expo-mlkit-ocr');
    } catch {
      mod = null;
    }
  }
  return mod;
}

/** Cihazda OCR kullanılabilir mi (geliştirme derlemesinde evet, Expo Go'da hayır) */
export function localOcrAvailable(): boolean {
  try {
    return !!mlkit()?.isSupported();
  } catch {
    return false;
  }
}

export async function recognizeTesseract(
  input: unknown,
  _lang: LangCode, // ML Kit Latin modeli İngilizce + Türkçe harfleri birlikte tanır
  onProgress?: ProgressFn
): Promise<OcrResult> {
  const m = mlkit();
  if (!m || !localOcrAvailable()) {
    throw new Error(
      'Cihazda OCR bu sürümde yok (Expo Go). Geliştirme derlemesi gerekli; ya da sunucuda Google Vision aç.'
    );
  }
  onProgress?.(0.2, 'Metin okunuyor');
  const res = await m.recognizeText(String(input));
  onProgress?.(1, 'Tamam');
  return { text: res.blocks.length ? joinLines(res.blocks.flatMap((b) => b.lines)) : res.text };
}

type Line = { text: string; boundingBox: { y: number; height: number } };

/**
 * ML Kit seyrek aralıklı basılı sayfada her satırı ayrı blok sayabiliyor. Boş satırı (paragraf)
 * sadece satırlar arası boşluk sayfanın tipik aralığından belirgin büyükse koy.
 */
function joinLines(lines: Line[]): string {
  if (lines.length < 2) return lines.map((l) => l.text).join('\n');
  const median = (xs: number[]) => xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)];
  const gaps = lines.slice(1).map((l, i) => l.boundingBox.y - (lines[i].boundingBox.y + lines[i].boundingBox.height));
  const typical = Math.max(0, median(gaps));
  const lineH = median(lines.map((l) => l.boundingBox.height));
  let out = lines[0].text;
  lines.slice(1).forEach((l, i) => {
    out += (gaps[i] > typical * 1.5 + lineH * 0.5 ? '\n\n' : '\n') + l.text;
  });
  return out;
}
