// Ücretsiz yol (telefon): fotoğraflar tek PDF → paylaşım menüsü (Claude uygulaması seçilir), istem panoda.
import * as Clipboard from 'expo-clipboard';
import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { photosHtml } from './photos';

export async function sharePhotosPdf(fileTitle: string, images: string[], prompt: string): Promise<void> {
  await Clipboard.setStringAsync(prompt);
  const { uri } = await Print.printToFileAsync({ html: photosHtml(fileTitle, images) });
  // anlamlı dosya adı (Claude'da da bu adla görünür)
  const safe = fileTitle.replace(/[\/:*?"<>|]+/g, ' ').trim().slice(0, 80) || 'ders-notlari';
  const dest = new File(Paths.cache, `${safe}.pdf`);
  if (dest.exists) dest.delete();
  await new File(uri).copy(dest); // asenkron: paylaşmadan önce bitmeli
  if (!(await Sharing.isAvailableAsync())) throw new Error('Bu cihazda paylaşım yok.');
  await Sharing.shareAsync(dest.uri, { mimeType: 'application/pdf', dialogTitle: 'Claude uygulamasına gönder' });
}
