/** local: cihaz içi motor (web'de Tesseract, mobilde ileride ML Kit). cloud: Google Vision. */
export type EngineId = 'local' | 'cloud';
/** Gelişmiş: yönlendirmeyi elle ezmek için. 'route' = belge türüne göre otomatik. */
export type EngineOverride = 'route' | EngineId;
export type DocType = 'auto' | 'printed' | 'handwritten' | 'mixed';
export type LangCode = 'eng' | 'tur' | 'eng+tur';

export interface OcrSettings {
  /** Genel belge türü; her görsel ayrıca kendi türünü seçebilir */
  docType: DocType;
  /** Otomatik modda yerel motorun güveni bunun altındaysa buluta geçilir (0-100) */
  autoThreshold: number;
  engineOverride: EngineOverride;
  lang: LangCode;
  /** Gri ton + kontrast germe + küçük görselleri büyütme (sadece Tesseract) */
  enhance: boolean;
  /** Uyarlamalı siyah-beyaz (gölgeli/eşit olmayan ışıklı fotolarda faydalı) */
  binarize: boolean;
  /** Tek satır sonlarını birleştir, satır sonunda bölünmüş kelimeleri yapıştır */
  mergeLines: boolean;
  googleApiKey: string;
  /** Kelime anlamı (Claude Haiku) için; 7. adımda backend'e taşınacak */
  anthropicApiKey: string;
}

export const DEFAULT_SETTINGS: OcrSettings = {
  docType: 'auto',
  autoThreshold: 70,
  engineOverride: 'route',
  lang: 'eng',
  enhance: true,
  binarize: false,
  mergeLines: false,
  googleApiKey: '',
  anthropicApiKey: '',
};

export interface OcrImage {
  uri: string;
  base64?: string;
}

export interface OcrResult {
  text: string;
  /** 0-100 */
  confidence?: number;
}

/** runOcr çıktısı: metin + hangi motorun neden kullanıldığı */
export interface RoutedOcrResult extends OcrResult {
  engine: EngineId;
  /** Otomatik modda buluta geçildiyse nedeni */
  fallbackReason?: string;
  /** Kullanıcıya gösterilecek uyarı (anahtar yok, bulut hatası, düşük güven...) */
  warning?: string;
}

export const ENGINE_LABEL: Record<EngineId, string> = {
  local: 'Tesseract',
  cloud: 'Google Vision',
};

export const DOC_TYPE_LABEL: Record<DocType, string> = {
  auto: 'Otomatik',
  printed: 'Basılı',
  handwritten: 'El yazısı',
  mixed: 'Karışık',
};

/** El yazısı/Karışık seçilmiş ama anahtar yoksa arayüzde gösterilecek uyarı */
export function docTypeWarning(docType: DocType, s: OcrSettings): string | undefined {
  if ((docType === 'handwritten' || docType === 'mixed') && !s.googleApiKey.trim())
    return 'El yazısı için Google Vision API anahtarı gerekli. Anahtar yokken Tesseract kullanılır, sonuç zayıf olabilir.';
  return undefined;
}

export type ProgressFn = (progress: number, stage: string) => void;
