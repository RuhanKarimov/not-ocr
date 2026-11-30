// "Not ekle" listesini kalıcı tutar (telefon): uygulama kapanıp açılınca ya da güncellenince liste kaybolmasın.
//   notocr/queue/<id>.<uzantı>   listedeki fotoğrafların kopyası (seçici önbelleği sistemce silinebilir)
//   kv/importQueue.json          listenin kendisi
// Ayrıca kamera/galeri seçicinin önbelleğinde kalmış eski fotoğrafları bulur (kaybolanları kurtarmak için).
import { Directory, File, Paths } from 'expo-file-system';
import { loadValue, saveValue } from '../library/db';

const queueDir = new Directory(Paths.document, 'notocr', 'queue');
const pickerDir = new Directory(Paths.cache, 'ImagePicker');

/** Seçicinin önbelleğindeki kopyayı sil (fotoğraf kalıcı yere alındıktan sonra; kurtarma listesinde çıkmasın) */
export function discardPickerFile(uri: string) {
  try {
    if (uri.startsWith(pickerDir.uri)) {
      const f = new File(uri);
      if (f.exists) f.delete();
    }
  } catch {
    // yoksay
  }
}

/** Fotoğrafı kalıcı kuyruk klasörüne kopyalar, yeni uri'yi döndürür */
export async function keepFile(uri: string, id: string): Promise<string> {
  if (!uri.startsWith('file:') || uri.startsWith(queueDir.uri)) return uri;
  if (!queueDir.exists) queueDir.create({ intermediates: true, idempotent: true });
  const ext = (/\.(\w{3,4})$/.exec(uri)?.[1] ?? 'jpg').toLowerCase();
  const dest = new File(queueDir, `${id.replace(/[^a-z0-9_-]/gi, '_')}.${ext}`);
  // copy() asenkron: bitmeden asıl dosya silinirse kopya oluşmaz
  if (!dest.exists) await new File(uri).copy(dest);
  if (!dest.exists) throw new Error("Fotoğraf kopyalanamadı");
  discardPickerFile(uri);
  return dest.uri;
}

/** Kuyruktan çıkan (kaydedilen/silinen) fotoğrafın kopyasını sil */
export function dropFile(uri: string) {
  try {
    if (uri.startsWith(queueDir.uri)) {
      const f = new File(uri);
      if (f.exists) f.delete();
    }
  } catch {
    // yoksay
  }
}

export const loadQueue = <T>() => loadValue<T[]>('importQueue');
export const saveQueue = (items: unknown[]) => saveValue('importQueue', items);

/** Seçicinin önbelleğindeki fotoğraflar (en yeni önce) */
export async function findPickerPhotos(): Promise<string[]> {
  try {
    if (!pickerDir.exists) return [];
    return pickerDir
      .list()
      .filter((x): x is File => x instanceof File && /\.(jpe?g|png|webp|heic)$/i.test(x.name))
      .map((f) => ({ uri: f.uri, t: f.modificationTime ?? 0 }))
      .sort((a, b) => b.t - a.t)
      .map((x) => x.uri);
  } catch {
    return [];
  }
}
