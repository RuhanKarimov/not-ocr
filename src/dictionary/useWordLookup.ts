// Kelimeye dokununca anlam: seçili kelimenin durumu (yükleniyor / sonuç / hata).
// ownerId: kelimenin ait olduğu metin (OCR kartı ya da kütüphane sayfası).
import { useRef, useState } from 'react';
import type { Lookup } from '../components/TappableText';
import { loadSettings } from '../settings';
import { sentenceAt } from '../utils/text';
import { defineWord, getCachedDefinition } from './define';

export function useWordLookup() {
  const [lookup, setLookup] = useState<Lookup | null>(null);
  const ref = useRef<Lookup | null>(null);
  const set = (l: Lookup | null) => {
    ref.current = l;
    setLookup(l);
  };

  const lookupWord = async (ownerId: string, text: string, word: string, start: number) => {
    const sentence = sentenceAt(text, start);
    const base = { itemId: ownerId, word, start, sentence };
    const cached = getCachedDefinition(word, sentence);
    if (cached) return set({ ...base, status: 'done', info: cached });
    set({ ...base, status: 'loading' });
    const still = () => {
      const c = ref.current;
      return !!c && c.itemId === ownerId && c.start === start && c.word === word;
    };
    try {
      const info = await defineWord(word, sentence, loadSettings().apiUrl);
      if (still()) set({ ...base, status: 'done', info });
    } catch (e: any) {
      if (still()) set({ ...base, status: 'error', error: String(e?.message ?? e) });
    }
  };

  return { lookup, lookupWord, closeLookup: () => set(null) };
}
