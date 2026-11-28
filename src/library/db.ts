// Mobil: uygulamanın belgeler klasörü (sistem silmez). Web'de db.web.ts (IndexedDB) yüklenir.
//   notocr/kv/<anahtar>.json   kütüphane, sözlük
//   notocr/images/<id>.jpg     sayfa fotoğrafları (uzun kenar en fazla 2000 px)
// Dışa aktarımlar db.web.ts ile aynı; "saklanabilir görsel" burada dosya uri'si, web'de Blob.
import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

const root = new Directory(Paths.document, 'notocr');
const kvDir = new Directory(root, 'kv');
const imgDir = new Directory(root, 'images');

function ensureDirs() {
  for (const d of [root, kvDir, imgDir]) if (!d.exists) d.create({ intermediates: true, idempotent: true });
}

const safe = (key: string) => key.replace(/[^a-z0-9._-]/gi, '_');

export async function loadValue<T>(key: string): Promise<T | undefined> {
  const f = new File(kvDir, `${safe(key)}.json`);
  if (!f.exists) return undefined;
  return JSON.parse(await f.text()) as T;
}

export async function saveValue(key: string, value: unknown): Promise<void> {
  ensureDirs();
  // önce geçici dosyaya yaz, sonra yerine koy: yazarken uygulama kapanırsa eski kayıt bozulmasın
  const tmp = new File(kvDir, `${safe(key)}.tmp`);
  const dest = new File(kvDir, `${safe(key)}.json`);
  if (tmp.exists) tmp.delete();
  tmp.create();
  await tmp.write(JSON.stringify(value));
  if (dest.exists) dest.delete();
  await tmp.move(dest);
}

/** toStoredImage'ın döndürdüğü geçici dosyayı kalıcı klasöre taşır */
export async function putImage(id: string, img: string): Promise<void> {
  ensureDirs();
  const dest = new File(imgDir, `${safe(id)}.jpg`);
  if (dest.exists) dest.delete();
  await new File(img).copy(dest);
}

export async function deleteImages(ids: string[]): Promise<void> {
  for (const id of ids) {
    const f = new File(imgDir, `${safe(id)}.jpg`);
    if (f.exists) f.delete();
  }
}

export async function imageUri(id: string): Promise<string | undefined> {
  const f = new File(imgDir, `${safe(id)}.jpg`);
  return f.exists ? f.uri : undefined;
}

/** Saklanabilir görsel: uzun kenar en fazla 2000 px, JPEG; geçici dosya uri'si döner */
export async function toStoredImage(uri: string): Promise<string | undefined> {
  if (!uri) return undefined;
  const ctx = ImageManipulator.manipulate(uri);
  const ref = await ctx.renderAsync();
  const long = Math.max(ref.width, ref.height);
  let out = ref;
  if (long > 2000) {
    const scale = 2000 / long;
    out = await ImageManipulator.manipulate(uri)
      .resize({ width: Math.round(ref.width * scale), height: Math.round(ref.height * scale) })
      .renderAsync();
  }
  const saved = await out.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });
  return saved.uri;
}
