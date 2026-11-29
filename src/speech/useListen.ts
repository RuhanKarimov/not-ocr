// Sayfayı dinleme: metni konuşmacılara böler (bir kez, sayfaya kaydedilir), her parçayı karakterin
// sesiyle sırayla çalar, bir sonrakini önceden indirir. Karakter sesi değişirse sonraki parçadan itibaren geçerli.
import { useEffect, useRef, useState } from 'react';
import { useLibrary } from '../library/LibraryContext';
import { locatePage, mergeCast, updatePage, voiceFor, type ScriptSegment } from '../library/model';
import { fetchScript, fetchSpeech, setWaitListener, textHash } from './api';
import { getClip, pausePlayback, playUri, resumePlayback, stopPlayback } from './player';

export type ListenStatus = 'idle' | 'preparing' | 'loading' | 'playing' | 'paused' | 'error';

export interface ListenState {
  status: ListenStatus;
  index: number;
  error?: string;
}

const SAMPLE = 'Hello! This is how I sound.';

export function useListen(pageId: string) {
  const { lib, update } = useLibrary();
  const libRef = useRef(lib);
  libRef.current = lib;
  const [state, setState] = useState<ListenState>({ status: 'idle', index: 0 });
  const run = useRef(0);

  const page = lib.pages[pageId];
  const segments =
    page?.script && page.script.hash === textHash(page.text) ? page.script.segments : undefined;

  // Gemini sınırı yüzünden beklerken kartta göster
  const [waiting, setWaiting] = useState(false);
  useEffect(() => {
    setWaitListener(setWaiting);
    return () => setWaitListener(null);
  }, []);

  // sayfa değişince ya da ekrandan çıkınca sustur
  useEffect(() => {
    setState({ status: 'idle', index: 0 });
    return () => {
      run.current++;
      stopPlayback();
    };
  }, [pageId]);

  async function ensureScript(): Promise<ScriptSegment[]> {
    const l = libRef.current;
    const p = l.pages[pageId];
    const book = locatePage(l, pageId)?.book;
    if (!p || !book) throw new Error('Sayfa bulunamadı.');
    const hash = textHash(p.text);
    if (p.script?.hash === hash) return p.script.segments;
    const segs = await fetchScript(p.text, book.cast ?? []);
    update((x) => mergeCast(updatePage(x, pageId, { script: { hash, segments: segs } }), book.id, segs));
    return segs;
  }

  /** Konuşmacının sesi; karakter henüz kaydedilmediyse kaydedileceği sesle aynısı (mergeCast belirleyici) */
  function voiceOf(segs: ScriptSegment[], speaker: string): string {
    const l = libRef.current;
    const bookId = locatePage(l, pageId)?.book.id;
    const book = bookId ? locatePage(mergeCast(l, bookId, segs), pageId)?.book : undefined;
    return book ? voiceFor(book, speaker) : 'Charon';
  }

  const clip = (segs: ScriptSegment[], i: number) => {
    const seg = segs[i];
    const voice = voiceOf(segs, seg.speaker);
    return getClip(textHash(`${voice}|${seg.text}`), () => fetchSpeech(seg.text, voice));
  };

  async function play(from = 0) {
    const my = ++run.current;
    stopPlayback();
    let i = Math.max(0, from);
    try {
      setState({ status: 'preparing', index: i });
      const segs = await ensureScript();
      if (run.current !== my) return;
      if (!segs.length) throw new Error('Okunacak metin bulunamadı.');
      for (; i < segs.length; i++) {
        setState({ status: 'loading', index: i });
        const uri = await clip(segs, i);
        if (i + 1 < segs.length) clip(segs, i + 1).catch(() => {}); // sonrakini önceden indir
        if (run.current !== my) return;
        setState({ status: 'playing', index: i });
        await playUri(uri);
        if (run.current !== my) return;
      }
      setState({ status: 'idle', index: 0 });
    } catch (e: any) {
      if (run.current === my) setState({ status: 'error', index: i, error: String(e?.message ?? e) });
    }
  }

  return {
    state,
    waiting,
    segments,
    play,
    pause: () => {
      if (state.status !== 'playing') return;
      pausePlayback();
      setState((s) => ({ ...s, status: 'paused' }));
    },
    resume: () => {
      resumePlayback();
      setState((s) => ({ ...s, status: 'playing' }));
    },
    stop: () => {
      run.current++;
      stopPlayback();
      setState({ status: 'idle', index: 0 });
    },
    /** Ses seçerken kısa örnek (dinleme sürmüyorken) */
    sample: async (voice: string) => {
      if (state.status === 'playing' || state.status === 'loading' || state.status === 'preparing') return;
      try {
        const uri = await getClip(textHash(`${voice}|${SAMPLE}`), () => fetchSpeech(SAMPLE, voice));
        await playUri(uri);
      } catch {
        // örnek çalınamazsa sessizce geç
      }
    },
  };
}

export type Listen = ReturnType<typeof useListen>;
