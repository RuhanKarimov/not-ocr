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
  // bloklar arasında boş satır: paragraflar korunsun
  const text = res.blocks.length ? res.blocks.map((b) => b.lines.map((l) => l.text).join('\n')).join('\n\n') : res.text;
  return { text };
}
