// Sözlük durumu: tüm ekranlar aynı sözlüğü görür, değişiklikler sırayla kalıcı depoya yazılır.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { loadValue, saveValue } from '../library/db';
import { EMPTY_VOCAB, formIndex, type Vocab, type VocabStatus } from './model';

const KEY = 'vocab';

interface Ctx {
  vocab: Vocab;
  /** küçük harfli hâl → durum (okurken işaretlemek için) */
  forms: Map<string, VocabStatus>;
  update: (fn: (v: Vocab) => Vocab) => void;
  /** Değişikliği yapmadan önce güncel sözlüğü okumak için (asenkron işlerde) */
  current: () => Vocab;
}

const VocabCtx = createContext<Ctx | null>(null);

export function VocabProvider({ children }: { children: React.ReactNode }) {
  const [vocab, setVocab] = useState<Vocab>(EMPTY_VOCAB);
  const ref = useRef<Vocab>(EMPTY_VOCAB);
  const queue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    loadValue<Vocab>(KEY)
      .then((v) => {
        if (v?.version === 1) {
          ref.current = v;
          setVocab(v);
        }
      })
      .catch(() => {});
  }, []);

  const update = useCallback((fn: (v: Vocab) => Vocab) => {
    const next = fn(ref.current);
    if (next === ref.current) return;
    ref.current = next;
    setVocab(next);
    queue.current = queue.current.then(() => saveValue(KEY, next)).catch(() => {});
  }, []);

  const forms = useMemo(() => formIndex(vocab), [vocab]);

  return (
    <VocabCtx.Provider value={{ vocab, forms, update, current: () => ref.current }}>
      {children}
    </VocabCtx.Provider>
  );
}

export function useVocab(): Ctx {
  const ctx = useContext(VocabCtx);
  if (!ctx) throw new Error('useVocab, VocabProvider içinde kullanılmalı');
  return ctx;
}
