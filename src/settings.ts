// Uygulama ayarları (OCR + sunucu adresi): web'de localStorage.
import { DEFAULT_SETTINGS, type OcrSettings } from './ocr';
import { loadJSON, saveJSON } from './utils/storage';

export const SETTINGS_KEY = 'notocr.settings';

export function loadSettings(): OcrSettings {
  const s: any = loadJSON(SETTINGS_KEY, DEFAULT_SETTINGS);
  // Eski sürümlerde tarayıcıya kaydedilmiş API anahtarlarını sil (artık sunucuda)
  if ('googleApiKey' in s || 'anthropicApiKey' in s || 'engine' in s) {
    delete s.googleApiKey;
    delete s.anthropicApiKey;
    delete s.engine;
    saveJSON(SETTINGS_KEY, s);
  }
  // v2: basılı notlara göre yeni varsayılanlar (bir kez uygulanır, sonra kullanıcı değiştirebilir)
  if (!s.v2) {
    Object.assign(s, { docType: 'printed', mergeLines: true, v2: true });
    saveJSON(SETTINGS_KEY, s);
  }
  return s;
}

export const saveSettings = (s: OcrSettings) => saveJSON(SETTINGS_KEY, s);
