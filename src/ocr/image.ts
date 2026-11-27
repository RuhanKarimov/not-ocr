// Mobil (native) sürüm. Web'de bunun yerine image.web.ts yüklenir.
import type { OcrImage } from './types';

export async function preprocessForOcr(
  uri: string,
  _opts: { enhance: boolean; binarize: boolean }
): Promise<string> {
  // Mobil ön işleme ileride (expo-image-manipulator vb.) eklenecek
  return uri;
}

export async function getJpegBase64(image: OcrImage, _maxSide = 2400): Promise<string> {
  if (image.base64) return image.base64;
  if (image.uri.startsWith('data:')) return image.uri.split(',')[1];
  throw new Error('Görselin base64 verisi yok (picker base64: true ile çağrılmalı)');
}
