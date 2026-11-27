// Mobil yer tutucu: bellek içi (uygulama kapanınca silinir). Web'de db.web.ts (IndexedDB) yüklenir.
// 8. adımda (mobil) expo-file-system / SQLite ile kalıcı hale getirilecek; dışa aktarımlar aynı kalmalı.
const kv = new Map<string, unknown>();

export async function loadValue<T>(key: string): Promise<T | undefined> {
  return kv.get(key) as T | undefined;
}
export async function saveValue(key: string, value: unknown): Promise<void> {
  kv.set(key, value);
}
export async function putImage(_id: string, _blob: Blob): Promise<void> {}
export async function deleteImages(_ids: string[]): Promise<void> {}
export async function imageUri(_id: string): Promise<string | undefined> {
  return undefined;
}
export async function toStoredImage(_uri: string): Promise<Blob | undefined> {
  return undefined;
}
