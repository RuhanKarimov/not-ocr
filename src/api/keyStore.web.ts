// Web'de API anahtarları: bu tarayıcının yerel deposu (şifresiz; sadece kendi bilgisayarında kullan)
const KEY = 'notocr.apikeys';

export async function readRaw(): Promise<string | null> {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export async function writeRaw(v: string | null): Promise<void> {
  try {
    if (v == null) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, v);
  } catch {
    // depolama kapalı (gizli pencere vb.)
  }
}
