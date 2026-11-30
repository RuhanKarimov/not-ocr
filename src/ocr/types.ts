import { Platform } from 'react-native';

/** local: cihaz içi motor (web'de Tesseract, mobilde ML Kit). cloud: Google Vision. */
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
  /** Backend adresi; boşsa EXPO_PUBLIC_API_URL / http://localhost:8787. API anahtarları sunucuda. */
  apiUrl: string;
  /** text: fotoğraf metne çevrilir (OCR). photo: sadece fotoğraf olarak saklanır, metne çevrilmez. */
  saveMode: 'text' | 'photo';
}

export const DEFAULT_SETTINGS: OcrSettings = {
  // notlar çoğunlukla basılı (PDF benzeri): cihazdaki motor, paragraf satırları birleşik
  docType: 'printed',
  autoThreshold: 70,
  engineOverride: 'route',
  lang: 'eng',
  enhance: true,
  binarize: false,
  mergeLines: true,
  apiUrl: '',
  saveMode: 'text',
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
  local: Platform.OS === 'web' ? 'Tesseract' : 'ML Kit',
  cloud: 'Google Vision',
};

export const DOC_TYPE_LABEL: Record<DocType, string> = {
  auto: 'Otomatik',
  printed: 'Basılı',
  handwritten: 'El yazısı',
  mixed: 'Karışık',
};

/** El yazısı/Karışık seçilmiş ama sunucuda Google Vision yoksa arayüzde gösterilecek uyarı */
export function docTypeWarning(docType: DocType, visionAvailable: boolean): string | undefined {
  if ((docType === 'handwritten' || docType === 'mixed') && !visionAvailable)
    return 'El yazısı için Google Vision gerekli ama sunucuda kullanılamıyor. Tesseract kullanılır, sonuç zayıf olabilir.';
  return undefined;
}

export type ProgressFn = (progress: number, stage: string) => void;
