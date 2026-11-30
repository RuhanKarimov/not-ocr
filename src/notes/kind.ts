// Ders türünü değiştirme onayı (her yerde aynı metin; silme değil, "Değiştir")
import type { BookKind } from '../library/model';
import { confirmAsync } from '../utils/confirm';

export function confirmKindChange(title: string, to: BookKind): Promise<boolean> {
  return confirmAsync(
    to === 'notes'
      ? `"${title}" fotoğraf notları dersine dönüşsün mü? Sayfaların olduğu gibi kalır. Bundan sonra fotoğraflar metne çevrilmez ve her ders günü ayrı bölüm olur.`
      : `"${title}" İngilizce metin dersine dönüşsün mü? Sayfaların olduğu gibi kalır. Metne çevirme, kelime anlamı ve seslendirme açılır.`,
    {
      title: 'Ders türü değişsin mi?',
      ok: 'Değiştir',
      tone: 'primary',
      icon: to === 'notes' ? 'camera-outline' : 'document-text-outline',
    }
  );
}
