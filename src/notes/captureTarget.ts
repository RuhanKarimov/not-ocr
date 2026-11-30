// Hedef ders: derste çekilen fotoğrafların gideceği ders. Bir kez seçilir, uygulama kapansa da kalır.
import { useSyncExternalStore } from 'react';
import { loadJSON, saveJSON } from '../utils/storage';

const KEY = 'notocr.captureTarget';
let current: string | null = loadJSON<{ bookId: string | null }>(KEY, { bookId: null }).bookId;
const listeners = new Set<() => void>();

export function setCaptureTarget(bookId: string | null) {
  current = bookId;
  saveJSON(KEY, { bookId });
  listeners.forEach((l) => l());
}

export function useCaptureTarget(): string | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current
  );
}
