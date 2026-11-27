// Kelimeye dokununca anlam: seçili kelimenin durumu (yükleniyor / sonuç / hata).
// ownerId: kelimenin ait olduğu metin (OCR kartı ya da kütüphane sayfası).
// Sözlükle birlikte çalışır:
//  - bu cümle sözlükte zaten kayıtlıysa istek atmadan kayıtlı anlam gösterilir
//  - kelime sözlükte başka cümlelerle varsa, kayıtlı anlamlar sunucuya gönderilir;
//    sunucu bu cümledeki anlamın hangisi olduğunu (ya da yeni olduğunu) söyler
import { useRef, useState } from 'react';
import type { Lookup } from '../components/TappableText';
import { loadSettings } from '../settings';
import { sentenceAt } from '../utils/text';
import { findByForm, senseWithSentence } from '../vocab/model';
import { useVocab } from '../vocab/VocabContext';
import { defineWord, getCachedDefinition } from './define';

export function useWordLookup() {
  const { current } = useVocab();
  const [lookup, setLookup] = useState<Lookup | null>(null);
  const ref = useRef<Lookup | null>(null);
  const set = (l: Lookup | null) => {
    ref.current = l;
    setLookup(l);
  };

  const lookupWord = async (ownerId: string, text: string, word: string, start: number) => {
    const sentence = sentenceAt(text, start);
    const base = { itemId: ownerId, word, start, sentence };
    const entry = findByForm(current(), word);

    // 1) bu cümle sözlükte kayıtlı: istek yok
    const here = entry && senseWithSentence(entry, sentence);
    if (entry && here) {
      return set({
        ...base,
        status: 'done',
        info: {
          lemma: entry.lemma,
          part_of_speech: here.partOfSpeech,
          definition: here.definition,
          example: here.example,
        },
        matchSenseId: here.id,
      });
    }

    // 2) kayıtlı anlamlarla karşılaştırmalı sorgu
    const senses = entry?.senses ?? [];
    const known = senses.map((s) => s.definition);
    const withMatch = (info: NonNullable<Lookup['info']>): Lookup => ({
      ...base,
      status: 'done',
      info,
      matchSenseId: info.same_as ? senses[info.same_as - 1]?.id : undefined,
    });
    const cached = getCachedDefinition(word, sentence, known);
    if (cached) return set(withMatch(cached));
    set({ ...base, status: 'loading' });
    const still = () => {
      const c = ref.current;
      return !!c && c.itemId === ownerId && c.start === start && c.word === word;
    };
    try {
      const info = await defineWord(word, sentence, loadSettings().apiUrl, known);
      if (still()) set(withMatch(info));
    } catch (e: any) {
      if (still()) set({ ...base, status: 'error', error: String(e?.message ?? e) });
    }
  };

  return { lookup, lookupWord, closeLookup: () => set(null) };
}
