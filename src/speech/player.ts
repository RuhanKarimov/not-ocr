// Mobil ses çalar: Gemini'nin WAV'ı önbellek klasörüne yazılır (tekrar dinlemek ücretsiz), expo-audio ile çalınır.
// Web'de player.web.ts. Dışa aktarımlar aynı.
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { Directory, File, Paths } from 'expo-file-system';

const dir = new Directory(Paths.cache, 'tts');
const pending = new Map<string, Promise<string>>();
const safe = (key: string) => key.replace(/[^a-z0-9_-]/gi, '_');

/** Parçanın dosya adresi; yoksa load() ile sunucudan alınıp yazılır */
export function getClip(key: string, load: () => Promise<string>): Promise<string> {
  const f = new File(dir, `${safe(key)}.wav`);
  if (f.exists) return Promise.resolve(f.uri);
  let p = pending.get(key);
  if (!p) {
    p = (async () => {
      try {
        const b64 = await load();
        if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
        if (!f.exists) f.create();
        await f.write(b64, { encoding: 'base64' });
        return f.uri;
      } finally {
        pending.delete(key);
      }
    })();
    pending.set(key, p);
  }
  return p;
}

let player: AudioPlayer | null = null;
let sub: { remove(): void } | null = null;
let finish: (() => void) | null = null;
let modeSet = false;

function release() {
  sub?.remove();
  sub = null;
  player?.remove();
  player = null;
}

/** Çalar; bitince ya da stopPlayback() ile durdurulunca çözülür */
export function playUri(uri: string): Promise<void> {
  stopPlayback();
  if (!modeSet) {
    modeSet = true;
    setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
  }
  return new Promise((resolve) => {
    const p = createAudioPlayer({ uri });
    player = p;
    finish = resolve;
    sub = p.addListener('playbackStatusUpdate', (st) => {
      if (st.didJustFinish && player === p) {
        release();
        finish = null;
        resolve();
      }
    });
    p.play();
  });
}

export function pausePlayback() {
  player?.pause();
}

export function resumePlayback() {
  player?.play();
}

export function stopPlayback() {
  player?.pause();
  release();
  const f = finish;
  finish = null;
  f?.();
}
