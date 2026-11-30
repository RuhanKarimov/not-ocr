// Kütüphane durumu: tüm ekranlar aynı veriyi görür, her değişiklik sırayla kalıcı depoya yazılır.
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { deleteImages, loadValue, putImage, saveValue, toStoredImage } from './db';
import { EMPTY_LIBRARY, addPages, newId, type Library, type Page } from './model';

const KEY = 'library';

/** OCR sonucundan kütüphaneye eklenecek sayfa */
export interface NewPageInput {
  uri?: string;
  text: string;
  rawText: string;
  sourceName: string;
  engine?: string;
  confidence?: number;
}

type Change = Library | [Library, string[]];

interface Ctx {
  lib: Library;
  ready: boolean;
  /** Kalıcı depoya yazma hatası (yer yok vb.) */
  saveError: string;
  /** Saf model fonksiyonuyla değişiklik; [lib, silinecekGörseller] de dönebilir */
  update: (fn: (lib: Library) => Change) => void;
  /** Sayfaları (görselleriyle) bölümün sonuna ekler */
  savePages: (bookId: string, sectionId: string, inputs: NewPageInput[]) => Promise<void>;
}

const LibraryContext = createContext<Ctx | null>(null);

export function LibraryProvider({ children }: { children: React.ReactNode }) {
  const [lib, setLib] = useState<Library>(EMPTY_LIBRARY);
  const libRef = useRef<Library>(EMPTY_LIBRARY);
  const [ready, setReady] = useState(false);
  const [saveError, setSaveError] = useState('');
  // yazmalar sırayla: eski bir kayıt yenisinin üzerine yazılmasın
  const queue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    loadValue<Library>(KEY)
      .then((stored) => {
        if (stored?.version === 1) {
          libRef.current = stored;
          setLib(stored);
        }
      })
      .catch((e) => setSaveError('Kütüphane yüklenemedi: ' + String(e?.message ?? e)))
      .finally(() => setReady(true));
  }, []);

  const persist = (next: Library, removedImages: string[]) => {
    queue.current = queue.current
      .then(() => saveValue(KEY, next))
      .then(() => deleteImages(removedImages))
      .then(() => setSaveError(''))
      .catch((e) => setSaveError('Kaydedilemedi: ' + String(e?.message ?? e)));
  };

  const update = useCallback((fn: (lib: Library) => Change) => {
    const res = fn(libRef.current);
    const [next, removed] = Array.isArray(res) ? res : [res, []];
    if (next === libRef.current) return;
    libRef.current = next;
    setLib(next);
    persist(next, removed);
  }, []);

  const savePages = useCallback(
    async (bookId: string, sectionId: string, inputs: NewPageInput[]) => {
      const pages: Omit<Page, 'id' | 'createdAt'>[] = [];
      for (const inp of inputs) {
        let imageId: string | undefined;
        // fotoğraf kopyalanamazsa sayfayı fotoğrafsız kaydetme: bir kez daha dene, olmazsa hata ver
        // (çağıran taraf listedeki fotoğrafı silmez, kullanıcı tekrar deneyebilir)
        let blob: Awaited<ReturnType<typeof toStoredImage>> | undefined;
        if (inp.uri) {
          blob = await toStoredImage(inp.uri).catch(() => toStoredImage(inp.uri!)).catch(() => undefined);
          if (!blob) throw new Error(`"${inp.sourceName}" fotoğrafı kaydedilemedi; hiçbir şey kaydedilmedi, tekrar dene.`);
        }
        if (blob) {
          imageId = newId('img');
          await putImage(imageId, blob);
        }
        pages.push({
          text: inp.text,
          rawText: inp.rawText,
          imageId,
          sourceName: inp.sourceName,
          engine: inp.engine,
          confidence: inp.confidence,
        });
      }
      update((l) => addPages(l, bookId, sectionId, pages));
    },
    [update]
  );

  return (
    <LibraryContext.Provider value={{ lib, ready, saveError, update, savePages }}>
      {children}
    </LibraryContext.Provider>
  );
}

export function useLibrary(): Ctx {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error('useLibrary, LibraryProvider içinde kullanılmalı');
  return ctx;
}
