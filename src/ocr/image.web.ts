// Web'e özel görüntü işlemleri (canvas). Mobilde image.ts kullanılır.
import type { OcrImage } from './types';

function loadImage(uri: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Görsel açılamadı'));
    img.src = uri;
  });
}

function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas desteklenmiyor');
  return { c, ctx };
}

/**
 * Tesseract için ön işleme:
 * - küçük görseli büyütür (Tesseract ~30px+ harf yüksekliğini sever), çok büyüğü küçültür
 * - gri ton + %1-%99 kontrast germe
 * - opsiyonel: Bradley uyarlamalı eşikleme (gölge / eşit olmayan ışık için)
 */
export async function preprocessForOcr(
  uri: string,
  opts: { enhance: boolean; binarize: boolean }
): Promise<HTMLCanvasElement | string> {
  if (!opts.enhance && !opts.binarize) return uri;

  const img = await loadImage(uri);
  const w0 = img.naturalWidth;
  const h0 = img.naturalHeight;
  const long = Math.max(w0, h0);
  let scale = 1;
  if (long < 1800) scale = Math.min(2.5, 2200 / long);
  else if (long > 3000) scale = 3000 / long;
  const w = Math.round(w0 * scale);
  const h = Math.round(h0 * scale);

  const { c, ctx } = makeCanvas(w, h);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);

  const imageData = ctx.getImageData(0, 0, w, h);
  const d = imageData.data;
  const n = w * h;
  const gray = new Uint8ClampedArray(n);
  const hist = new Uint32Array(256);

  for (let p = 0, i = 0; p < n; p++, i += 4) {
    const g = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) | 0;
    gray[p] = g;
    hist[g]++;
  }

  // Kontrast germe
  const loCut = n * 0.01;
  const hiCut = n * 0.99;
  let lo = 0;
  let hi = 255;
  let acc = 0;
  for (let v = 0; v < 256; v++) {
    acc += hist[v];
    if (acc >= loCut) { lo = v; break; }
  }
  acc = 0;
  for (let v = 0; v < 256; v++) {
    acc += hist[v];
    if (acc >= hiCut) { hi = v; break; }
  }
  const range = Math.max(1, hi - lo);
  for (let p = 0; p < n; p++) {
    gray[p] = ((gray[p] - lo) * 255) / range; // Uint8ClampedArray otomatik 0-255'e sıkıştırır
  }

  if (opts.binarize) {
    // Bradley-Roth: her pikseli çevresindeki ortalamaya göre eşikle (integral image ile)
    const W = w + 1;
    const integral = new Uint32Array(W * (h + 1));
    for (let y = 0; y < h; y++) {
      let rowSum = 0;
      for (let x = 0; x < w; x++) {
        rowSum += gray[y * w + x];
        integral[(y + 1) * W + (x + 1)] = integral[y * W + (x + 1)] + rowSum;
      }
    }
    const r = Math.max(8, Math.round(Math.max(w, h) / 60));
    const t = 0.12;
    const out = new Uint8ClampedArray(n);
    for (let y = 0; y < h; y++) {
      const y1 = Math.max(0, y - r);
      const y2 = Math.min(h - 1, y + r);
      for (let x = 0; x < w; x++) {
        const x1 = Math.max(0, x - r);
        const x2 = Math.min(w - 1, x + r);
        const count = (x2 - x1 + 1) * (y2 - y1 + 1);
        const sum =
          integral[(y2 + 1) * W + (x2 + 1)] -
          integral[y1 * W + (x2 + 1)] -
          integral[(y2 + 1) * W + x1] +
          integral[y1 * W + x1];
        out[y * w + x] = gray[y * w + x] * count < sum * (1 - t) ? 0 : 255;
      }
    }
    gray.set(out);
  }

  for (let p = 0, i = 0; p < n; p++, i += 4) {
    const v = gray[p];
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
    d[i + 3] = 255;
  }
  ctx.putImageData(imageData, 0, 0);
  return c;
}

/** Bulut OCR'a göndermek için: uzun kenarı maxSide'a indir, JPEG base64 döndür. */
export async function getJpegBase64(image: OcrImage, maxSide = 2400): Promise<string> {
  const img = await loadImage(image.uri);
  const long = Math.max(img.naturalWidth, img.naturalHeight);
  const scale = long > maxSide ? maxSide / long : 1;
  const w = Math.round(img.naturalWidth * scale);
  const h = Math.round(img.naturalHeight * scale);
  const { c, ctx } = makeCanvas(w, h);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return c.toDataURL('image/jpeg', 0.9).split(',')[1];
}
