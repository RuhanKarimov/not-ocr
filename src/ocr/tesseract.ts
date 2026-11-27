// Mobil (native) sürüm: Tesseract.js React Native içinde çalışmaz.
// Mobil sürümde burası cihaz içi OCR (Google ML Kit vb.) ile değiştirilecek.
import type { LangCode, OcrResult, ProgressFn } from './types';

export async function recognizeTesseract(
  _input: unknown,
  _lang: LangCode,
  _onProgress?: ProgressFn
): Promise<OcrResult> {
  throw new Error('Mobilde Tesseract henüz desteklenmiyor. Ayarlardan Google Vision seç.');
}
