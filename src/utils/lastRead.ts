// "Kaldığın yerden devam et": en son okunan sayfa ve okuma yazı boyutu (cihaza özel tercihler).
import { loadJSON, saveJSON } from './storage';

const KEY = 'notocr.reading';

interface ReadingPrefs {
  lastPageId?: string;
  lastAt?: number;
  /** okuma yazı boyutu (px) */
  size: number;
}

const DEFAULT: ReadingPrefs = { size: 18 };
export const READING_SIZES = [16, 18, 20, 22, 24] as const;

export const loadReading = (): ReadingPrefs => loadJSON(KEY, DEFAULT);

export function rememberPage(pageId: string) {
  saveJSON(KEY, { ...loadReading(), lastPageId: pageId, lastAt: Date.now() });
}

export function saveReadingSize(size: number) {
  saveJSON(KEY, { ...loadReading(), size });
}
