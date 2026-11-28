import { getJpegBase64, preprocessForOcr } from './image';
import { recognizeTesseract } from './tesseract';
import { recognizeGoogle } from './googleVision';
import { getCapabilities } from '../api/client';
import type {
  DocType,
  EngineId,
  OcrImage,
  OcrResult,
  OcrSettings,
  ProgressFn,
  RoutedOcrResult,
} from './types';

export * from './types';

/** Güven skoru olmayan yerel motorda (ML Kit) bundan az harf "okunamadı" sayılır */
const MIN_LETTERS = 20;

// --- Motor adaptörleri: platforma özel kısım sadece burası (mobilde local = ML Kit olacak) ---
async function runLocal(image: OcrImage, s: OcrSettings, onProgress?: ProgressFn): Promise<OcrResult> {
  onProgress?.(0, 'Ön işleme');
  const input = await preprocessForOcr(image.uri, { enhance: s.enhance, binarize: s.binarize });
  return recognizeTesseract(input as any, s.lang, onProgress);
}

async function runCloud(image: OcrImage, s: OcrSettings, onProgress?: ProgressFn): Promise<OcrResult> {
  onProgress?.(0.1, 'Görsel hazırlanıyor');
  const b64 = await getJpegBase64(image);
  onProgress?.(0.4, "Google Vision'a gönderiliyor");
  const res = await recognizeGoogle(b64, s.lang, s.apiUrl);
  onProgress?.(1, 'Tamam');
  return res;
}

// --- Yönlendirme planı (saf fonksiyon, platformdan bağımsız) ---
export type RoutePlan =
  | { kind: 'fixed'; engine: EngineId; warning?: string }
  | { kind: 'auto'; threshold: number; canFallback: boolean };

/** cloudAvailable: sunucuda Google Vision tanımlı ve sunucuya ulaşılabiliyor */
export function planRoute(docType: DocType, s: OcrSettings, cloudAvailable: boolean): RoutePlan {
  if (s.engineOverride !== 'route') return { kind: 'fixed', engine: s.engineOverride };
  switch (docType) {
    case 'printed':
      return { kind: 'fixed', engine: 'local' };
    case 'handwritten':
    case 'mixed':
      return cloudAvailable
        ? { kind: 'fixed', engine: 'cloud' }
        : {
            kind: 'fixed',
            engine: 'local',
            warning: 'Google Vision kullanılamıyor: el yazısı Tesseract ile okundu, sonuç zayıf olabilir.',
          };
    default:
      return { kind: 'auto', threshold: s.autoThreshold, canFallback: cloudAvailable };
  }
}

/**
 * Tek giriş noktası: belge türüne göre motoru seçer, Otomatik modda gerekirse buluta geçer.
 * docType verilmezse genel ayar kullanılır.
 */
export async function runOcr(
  image: OcrImage,
  settings: OcrSettings,
  onProgress?: ProgressFn,
  docType: DocType = settings.docType
): Promise<RoutedOcrResult> {
  const caps = await getCapabilities(settings.apiUrl);
  const plan = planRoute(docType, settings, caps.vision);

  if (plan.kind === 'fixed') {
    const res =
      plan.engine === 'cloud'
        ? await runCloud(image, settings, onProgress)
        : await runLocal(image, settings, onProgress);
    return { ...res, engine: plan.engine, warning: plan.warning };
  }

  // Otomatik: önce yerel, güven düşükse bulut
  let local: OcrResult;
  try {
    local = await runLocal(image, settings, (p, st) => onProgress?.(p * 0.7, st));
  } catch (e: any) {
    // yerel motor yok (ör. mobilde Expo Go): bulut varsa doğrudan ona geç
    if (!plan.canFallback) throw e;
    const cloud = await runCloud(image, settings, onProgress);
    return { ...cloud, engine: 'cloud', fallbackReason: 'cihazda OCR kullanılamıyor' };
  }
  // Mobil ML Kit güven skoru vermez: o durumda "çok az metin" ölçütü kullanılır
  const letters = (local.text.match(/\p{L}/gu) ?? []).length;
  const ok = local.confidence == null ? letters >= MIN_LETTERS : local.confidence >= plan.threshold;
  if (ok) return { ...local, engine: 'local' };

  const low =
    local.confidence == null
      ? `cihazda okunan metin çok kısa (${letters} harf)`
      : `Tesseract güveni %${Math.round(local.confidence)}, eşik %${plan.threshold}`;
  if (!plan.canFallback)
    return { ...local, engine: 'local', warning: `Düşük güven (${low}). Google Vision kullanılamadığı için denenmedi.` };

  try {
    const cloud = await runCloud(image, settings, (p, st) => onProgress?.(0.7 + p * 0.3, st));
    return { ...cloud, engine: 'cloud', fallbackReason: low };
  } catch (e: any) {
    return {
      ...local,
      engine: 'local',
      warning: `Düşük güven (${low}); Google Vision hatası: ${String(e?.message ?? e)}`,
    };
  }
}
