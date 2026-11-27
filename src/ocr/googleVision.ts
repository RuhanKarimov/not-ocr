// Google Cloud Vision (DOCUMENT_TEXT_DETECTION) - backend üzerinden; anahtar sunucuda.
// Web ve mobilde aynı şekilde çalışır (sadece fetch).
import { apiPost } from '../api/client';
import type { LangCode, OcrResult } from './types';

export function recognizeGoogle(base64: string, lang: LangCode, apiUrl?: string): Promise<OcrResult> {
  return apiPost<OcrResult>(apiUrl, '/api/vision', { image: base64, lang });
}
