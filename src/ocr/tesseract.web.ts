// Tesseract.js tarayıcıda CDN'den yüklenir (bundler sorunlarını önlemek için npm paketi kullanılmıyor).
// Dil modelleri ilk kullanımda indirilir, sonra tarayıcı önbelleğinde kalır.
import type { LangCode, OcrResult, ProgressFn } from './types';

const TESSERACT_CDN = 'https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js';

let loader: Promise<any> | null = null;
let workerPromise: Promise<any> | null = null;
let workerLang = '';
let currentProgress: ProgressFn | null = null;

const STAGES: Record<string, string> = {
  'loading tesseract core': 'OCR motoru yükleniyor',
  'initializing tesseract': 'OCR motoru başlatılıyor',
  'initialized tesseract': 'OCR motoru hazır',
  'loading language traineddata': 'Dil modeli indiriliyor',
  'loaded language traineddata': 'Dil modeli yüklendi',
  'initializing api': 'Hazırlanıyor',
  'initialized api': 'Hazır',
  'recognizing text': 'Metin okunuyor',
};

function loadTesseract(): Promise<any> {
  const w = window as any;
  if (w.Tesseract) return Promise.resolve(w.Tesseract);
  if (!loader) {
    loader = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = TESSERACT_CDN;
      s.async = true;
      s.onload = () =>
        w.Tesseract ? resolve(w.Tesseract) : reject(new Error('Tesseract.js yüklenemedi'));
      s.onerror = () => {
        loader = null;
        reject(new Error('Tesseract.js indirilemedi (internet bağlantısını kontrol et)'));
      };
      document.head.appendChild(s);
    });
  }
  return loader;
}

async function getWorker(lang: LangCode): Promise<any> {
  if (workerPromise && workerLang === lang) return workerPromise;
  if (workerPromise) {
    const old = await workerPromise.catch(() => null);
    if (old) await old.terminate().catch(() => {});
    workerPromise = null;
  }
  workerLang = lang;
  workerPromise = (async () => {
    const T = await loadTesseract();
    const worker = await T.createWorker(lang.split('+'), 1 /* OEM LSTM */, {
      logger: (m: { status: string; progress: number }) => {
        if (currentProgress) currentProgress(m.progress ?? 0, STAGES[m.status] ?? m.status);
      },
    });
    // Basılı sayfa: otomatik sayfa düzeni (PSM 3) + DPI bilgisi olmayan fotoğraflarda 300 varsay
    await worker.setParameters({ tessedit_pageseg_mode: '3', user_defined_dpi: '300' });
    return worker;
  })();
  workerPromise.catch(() => {
    workerPromise = null;
    workerLang = '';
  });
  return workerPromise;
}

export async function recognizeTesseract(
  input: HTMLCanvasElement | string,
  lang: LangCode,
  onProgress?: ProgressFn
): Promise<OcrResult> {
  currentProgress = onProgress ?? null;
  try {
    const worker = await getWorker(lang);
    const { data } = await worker.recognize(input);
    return { text: data.text ?? '', confidence: data.confidence };
  } finally {
    currentProgress = null;
  }
}
