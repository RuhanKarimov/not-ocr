// Web: IndexedDB. Kütüphane (JSON) 'kv' deposunda, sayfa fotoğrafları (Blob) 'images' deposunda.
// localStorage yerine IndexedDB: yüzlerce sayfa + görsel localStorage'ın ~5 MB sınırına sığmaz.
const DB_NAME = 'notocr';
const DB_VERSION = 1;

let dbPromise: Promise<IDBDatabase> | null = null;
function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
        if (!db.objectStoreNames.contains('images')) db.createObjectStore('images');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('Veritabanı açılamadı'));
    });
    dbPromise.catch(() => (dbPromise = null));
  }
  return dbPromise;
}

async function tx<T>(
  store: string,
  mode: IDBTransactionMode,
  fn: (s: IDBObjectStore) => IDBRequest | void
): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const t = db.transaction(store, mode);
    const req = fn(t.objectStore(store));
    t.oncomplete = () => resolve((req ? req.result : undefined) as T);
    t.onerror = () => reject(t.error ?? new Error('Veritabanı hatası'));
    t.onabort = () => reject(t.error ?? new Error('Veritabanı işlemi iptal edildi (yer kalmamış olabilir)'));
  });
}

export const loadValue = <T>(key: string) => tx<T | undefined>('kv', 'readonly', (s) => s.get(key));
export const saveValue = (key: string, value: unknown) =>
  tx<void>('kv', 'readwrite', (s) => {
    s.put(value, key);
  });

/** Web'de saklanabilir görsel Blob; mobilde (db.ts) dosya uri'si */
export const putImage = (id: string, blob: Blob) =>
  tx<void>('images', 'readwrite', (s) => {
    s.put(blob, id);
  });

export async function deleteImages(ids: string[]): Promise<void> {
  if (!ids.length) return;
  await tx<void>('images', 'readwrite', (s) => {
    for (const id of ids) s.delete(id);
  });
}

// Görüntülenen görsellerin object URL'leri (aynı görsel için tekrar oluşturulmaz)
const urlCache = new Map<string, string>();
export async function imageUri(id: string): Promise<string | undefined> {
  const hit = urlCache.get(id);
  if (hit) return hit;
  const blob = await tx<Blob | undefined>('images', 'readonly', (s) => s.get(id));
  if (!blob) return undefined;
  const url = URL.createObjectURL(blob);
  urlCache.set(id, url);
  return url;
}

/** Saklanabilir görsel: uzun kenar en fazla 2000 px, JPEG (sayfa başına ~200-400 KB) */
export async function toStoredImage(uri: string): Promise<Blob | undefined> {
  if (!uri) return undefined;
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new window.Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error('Görsel açılamadı'));
    i.src = uri;
  });
  const long = Math.max(img.naturalWidth, img.naturalHeight);
  const scale = long > 2000 ? 2000 / long : 1;
  const c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * scale);
  c.height = Math.round(img.naturalHeight * scale);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((resolve) => c.toBlob((b) => resolve(b ?? undefined), 'image/jpeg', 0.85));
}
