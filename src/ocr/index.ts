import { getJpegBase64, preprocessForOcr } from './image';
import { recognizeTesseract } from './tesseract';
import { recognizeGoogle } from './googleVision';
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
  const res = await recognizeGoogle(b64, s.googleApiKey, s.lang);
  onProgress?.(1, 'Tamam');
  return res;
}

// --- Yönlendirme planı (saf fonksiyon, platformdan bağımsız) ---
export type RoutePlan =
  | { kind: 'fixed'; engine: EngineId; warning?: string }
  | { kind: 'auto'; threshold: number; canFallback: boolean };

export function planRoute(docType: DocType, s: OcrSettings): RoutePlan {
  const hasKey = !!s.googleApiKey.trim();
  if (s.engineOverride !== 'route') return { kind: 'fixed', engine: s.engineOverride };
  switch (docType) {
    case 'printed':
      return { kind: 'fixed', engine: 'local' };
    case 'handwritten':
    case 'mixed':
      return hasKey
        ? { kind: 'fixed', engine: 'cloud' }
        : {
            kind: 'fixed',
            engine: 'local',
            warning: 'API anahtarı yok: el yazısı Tesseract ile okundu, sonuç zayıf olabilir.',
          };
    default:
      return { kind: 'auto', threshold: s.autoThreshold, canFallback: hasKey };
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
  const plan = planRoute(docType, settings);

  if (plan.kind === 'fixed') {
    const res =
      plan.engine === 'cloud'
        ? await runCloud(image, settings, onProgress)
        : await runLocal(image, settings, onProgress);
    return { ...res, engine: plan.engine, warning: plan.warning };
  }

  // Otomatik: önce yerel, güven düşükse bulut
  const local = await runLocal(image, settings, (p, st) => onProgress?.(p * 0.7, st));
  const conf = local.confidence ?? 0;
  if (conf >= plan.threshold) return { ...local, engine: 'local' };

  const low = `Tesseract güveni %${Math.round(conf)}, eşik %${plan.threshold}`;
  if (!plan.canFallback)
    return { ...local, engine: 'local', warning: `Düşük güven (${low}). API anahtarı olmadığı için Google Vision denenmedi.` };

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
