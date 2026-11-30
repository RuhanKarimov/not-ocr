// Mobil (native) sürüm. Web'de bunun yerine image.web.ts yüklenir.
// ML Kit kendi ön işlemesini yapar: görsel olduğu gibi verilir. Bulut OCR için küçültülüp JPEG'e çevrilir.
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import type { OcrImage } from './types';

export async function preprocessForOcr(uri: string, _opts: { enhance: boolean; binarize: boolean }): Promise<string> {
  return uri;
}

/** Bulut OCR'a göndermek için: uzun kenarı maxSide'a indir, JPEG base64 döndür */
export async function getJpegBase64(image: OcrImage, maxSide = 2400): Promise<string> {
  if (image.base64 && !image.uri) return image.base64;
  // baştan küçültülerek açılır (büyük fotoğrafta bellek taşmasın)
  const out = await ImageManipulator.manipulate(image.uri, { maxWidth: maxSide, maxHeight: maxSide }).renderAsync();
  const saved = await out.saveAsync({ format: SaveFormat.JPEG, compress: 0.85, base64: true });
  if (!saved.base64) throw new Error('Görsel hazırlanamadı');
  return saved.base64;
}
