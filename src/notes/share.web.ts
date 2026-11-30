// Ücretsiz yol (web): istem panoya kopyalanır, fotoğraflar yazdırma penceresinde açılır ("PDF olarak kaydet").
import { photosHtml } from './photos';

export async function sharePhotosPdf(fileTitle: string, images: string[], prompt: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(prompt);
  } catch {
    // pano izni yoksa istem yine de ekranda gösterilir
  }
  const w = window.open('', '_blank');
  if (!w) throw new Error('Açılır pencere engellendi; tarayıcıda izin ver.');
  w.document.write(photosHtml(fileTitle, images));
  w.document.close();
  w.onload = () => w.print();
}
