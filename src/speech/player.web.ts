// Web ses çalar: Gemini'nin WAV'ı Blob olarak bellekte tutulur, HTMLAudioElement ile çalınır.
// Mobilde player.ts (expo-audio + dosya önbelleği). Dışa aktarımlar aynı.

const clips = new Map<string, Promise<string>>();

function b64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Parçanın çalınabilir adresi; yoksa load() ile sunucudan alınır (aynı anahtar bir kez indirilir) */
export function getClip(key: string, load: () => Promise<string>): Promise<string> {
  let p = clips.get(key);
  if (!p) {
    p = load().then((b64) => URL.createObjectURL(new Blob([b64ToBytes(b64)], { type: 'audio/wav' })));
    p.catch(() => clips.delete(key));
    clips.set(key, p);
  }
  return p;
}

let audio: HTMLAudioElement | null = null;
let finish: (() => void) | null = null;

/** Çalar; bitince ya da stopPlayback() ile durdurulunca çözülür */
export function playUri(uri: string): Promise<void> {
  stopPlayback();
  return new Promise((resolve, reject) => {
    const a = new Audio(uri);
    audio = a;
    finish = resolve;
    a.onended = () => {
      if (audio === a) {
        audio = null;
        finish = null;
      }
      resolve();
    };
    a.onerror = () => reject(new Error('Ses çalınamadı.'));
    a.play().catch(reject);
  });
}

export function pausePlayback() {
  audio?.pause();
}

export function resumePlayback() {
  audio?.play().catch(() => {});
}

export function stopPlayback() {
  audio?.pause();
  audio = null;
  const f = finish;
  finish = null;
  f?.();
}
