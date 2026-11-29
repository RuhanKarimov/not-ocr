// Kütüphane veri modeli: Ders (kitap) → Bölüm (konu başlığı) → Sayfa.
// Sıra dizilerle tutulur (books, sections, pageIds). Fonksiyonlar saftır: yeni nesne döndürür.
import { DEFAULT_NARRATOR, VOICES, isNarrator, type Gender } from '../speech/voices';

/** Seslendirme için sayfanın konuşmacılara bölünmüş hâli */
export interface ScriptSegment {
  speaker: string;
  gender: Gender;
  text: string;
}

/** Bir karakter ve ona verilen ses (ders boyunca aynı kalır) */
export interface CastMember {
  name: string;
  gender: Gender;
  voice: string;
}

export interface Page {
  id: string;
  text: string;
  /** OCR'dan gelen ham metin (satır birleştirme ayarı değişince yeniden temizlemek için) */
  rawText: string;
  /** Görüntü deposundaki asıl fotoğraf (PDF metin sayfalarında yok) */
  imageId?: string;
  /** Kaynak dosya adı (foto_3.jpg, notlar.pdf – s.4) */
  sourceName: string;
  engine?: string;
  confidence?: number;
  createdAt: number;
  /** Seslendirme bölümlemesi; hash metnin özeti (metin değişince yeniden bölünür) */
  script?: { hash: string; segments: ScriptSegment[] };
}

export interface Section {
  id: string;
  title: string;
  pageIds: string[];
}

export interface Book {
  id: string;
  title: string;
  sections: Section[];
  createdAt: number;
  /** Karakterler ve sesleri (tüm sayfalarda aynı karakter aynı sesle okunur) */
  cast?: CastMember[];
  narratorVoice?: string;
}

export interface Library {
  version: 1;
  books: Book[];
  pages: Record<string, Page>;
}

export const EMPTY_LIBRARY: Library = { version: 1, books: [], pages: {} };

let idCounter = 0;
export const newId = (prefix: string) =>
  `${prefix}_${Date.now().toString(36)}_${(idCounter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

// --- yardımcılar ---
const mapBook = (lib: Library, bookId: string, fn: (b: Book) => Book): Library => ({
  ...lib,
  books: lib.books.map((b) => (b.id === bookId ? fn(b) : b)),
});
const mapSection = (b: Book, sectionId: string, fn: (s: Section) => Section): Book => ({
  ...b,
  sections: b.sections.map((s) => (s.id === sectionId ? fn(s) : s)),
});
function swap<T>(arr: T[], i: number, j: number): T[] {
  if (i < 0 || j < 0 || i >= arr.length || j >= arr.length) return arr;
  const a = arr.slice();
  [a[i], a[j]] = [a[j], a[i]];
  return a;
}

/** Sayfanın görünen başlığı: ilk dolu satır */
export function pageTitle(p: Page): string {
  const line = p.text.split('\n').find((l) => l.trim()) ?? '';
  const t = line.trim();
  return t ? (t.length > 70 ? t.slice(0, 70) + '…' : t) : '(boş sayfa)';
}

export const bookPageCount = (b: Book) => b.sections.reduce((n, s) => n + s.pageIds.length, 0);

/** Kitaptaki tüm sayfalar okuma sırasıyla */
export const bookPageOrder = (b: Book) => b.sections.flatMap((s) => s.pageIds);

export function locatePage(lib: Library, pageId: string) {
  for (const book of lib.books) {
    for (const section of book.sections) {
      const index = section.pageIds.indexOf(pageId);
      if (index !== -1) return { book, section, index };
    }
  }
  return undefined;
}

// --- dersler ---
export function addBook(lib: Library, title: string): [Library, string] {
  const id = newId('b');
  const book: Book = {
    id,
    title: title.trim() || 'Yeni ders',
    sections: [{ id: newId('s'), title: 'Genel', pageIds: [] }],
    createdAt: Date.now(),
  };
  return [{ ...lib, books: [...lib.books, book] }, id];
}

export const renameBook = (lib: Library, bookId: string, title: string) =>
  mapBook(lib, bookId, (b) => ({ ...b, title: title.trim() || b.title }));

export function moveBook(lib: Library, bookId: string, dir: -1 | 1): Library {
  const i = lib.books.findIndex((b) => b.id === bookId);
  return { ...lib, books: swap(lib.books, i, i + dir) };
}

/** Dersi ve tüm sayfalarını siler; silinecek görsel kimliklerini de döndürür */
export function deleteBook(lib: Library, bookId: string): [Library, string[]] {
  const book = lib.books.find((b) => b.id === bookId);
  if (!book) return [lib, []];
  const ids = bookPageOrder(book);
  const pages = { ...lib.pages };
  const images: string[] = [];
  for (const id of ids) {
    if (pages[id]?.imageId) images.push(pages[id].imageId!);
    delete pages[id];
  }
  return [{ ...lib, books: lib.books.filter((b) => b.id !== bookId), pages }, images];
}

// --- bölümler ---
export function addSection(lib: Library, bookId: string, title: string): [Library, string] {
  const id = newId('s');
  return [
    mapBook(lib, bookId, (b) => ({
      ...b,
      sections: [...b.sections, { id, title: title.trim() || 'Yeni bölüm', pageIds: [] }],
    })),
    id,
  ];
}

export const renameSection = (lib: Library, bookId: string, sectionId: string, title: string) =>
  mapBook(lib, bookId, (b) =>
    mapSection(b, sectionId, (s) => ({ ...s, title: title.trim() || s.title }))
  );

export const moveSection = (lib: Library, bookId: string, sectionId: string, dir: -1 | 1) =>
  mapBook(lib, bookId, (b) => {
    const i = b.sections.findIndex((s) => s.id === sectionId);
    return { ...b, sections: swap(b.sections, i, i + dir) };
  });

/** Bölümü ve sayfalarını siler (dersin son bölümü silinemez) */
export function deleteSection(lib: Library, bookId: string, sectionId: string): [Library, string[]] {
  const book = lib.books.find((b) => b.id === bookId);
  const section = book?.sections.find((s) => s.id === sectionId);
  if (!book || !section || book.sections.length <= 1) return [lib, []];
  const pages = { ...lib.pages };
  const images: string[] = [];
  for (const id of section.pageIds) {
    if (pages[id]?.imageId) images.push(pages[id].imageId!);
    delete pages[id];
  }
  const next = mapBook(lib, bookId, (b) => ({
    ...b,
    sections: b.sections.filter((s) => s.id !== sectionId),
  }));
  return [{ ...next, pages }, images];
}

// --- sayfalar ---
/** Sayfaları bölümün sonuna (verilen sırayla) ekler */
export function addPages(
  lib: Library,
  bookId: string,
  sectionId: string,
  pages: Omit<Page, 'id' | 'createdAt'>[]
): Library {
  const created: Page[] = pages.map((p) => ({ ...p, id: newId('p'), createdAt: Date.now() }));
  const next = mapBook(lib, bookId, (b) =>
    mapSection(b, sectionId, (s) => ({ ...s, pageIds: [...s.pageIds, ...created.map((p) => p.id)] }))
  );
  const all = { ...next.pages };
  for (const p of created) all[p.id] = p;
  return { ...next, pages: all };
}

export function updatePage(lib: Library, pageId: string, patch: Partial<Page>): Library {
  const p = lib.pages[pageId];
  if (!p) return lib;
  return { ...lib, pages: { ...lib.pages, [pageId]: { ...p, ...patch, id: p.id } } };
}

/** Sayfayı bölümü içinde bir yukarı/aşağı taşır */
export function movePage(lib: Library, pageId: string, dir: -1 | 1): Library {
  const loc = locatePage(lib, pageId);
  if (!loc) return lib;
  return mapBook(lib, loc.book.id, (b) =>
    mapSection(b, loc.section.id, (s) => ({ ...s, pageIds: swap(s.pageIds, loc.index, loc.index + dir) }))
  );
}

/** Sayfayı başka bir bölüme (başka bir derse de olabilir) taşır, hedefin sonuna ekler */
export function movePageTo(lib: Library, pageId: string, bookId: string, sectionId: string): Library {
  const loc = locatePage(lib, pageId);
  if (!loc || (loc.book.id === bookId && loc.section.id === sectionId)) return lib;
  const removed = mapBook(lib, loc.book.id, (b) =>
    mapSection(b, loc.section.id, (s) => ({ ...s, pageIds: s.pageIds.filter((id) => id !== pageId) }))
  );
  return mapBook(removed, bookId, (b) =>
    mapSection(b, sectionId, (s) => ({ ...s, pageIds: [...s.pageIds, pageId] }))
  );
}

// --- seslendirme: karakterler ve sesleri ---
const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Konuşmacının sesi: anlatıcı → dersin anlatıcı sesi, karakter → kendi sesi */
export function voiceFor(book: Book, speaker: string): string {
  if (isNarrator(speaker)) return book.narratorVoice ?? DEFAULT_NARRATOR;
  return book.cast?.find((m) => sameName(m.name, speaker))?.voice ?? book.narratorVoice ?? DEFAULT_NARRATOR;
}

/**
 * Yeni karakterleri derse ekler ve cinsiyetine uygun, en az kullanılan sesi verir
 * (mümkünse anlatıcının sesinden farklı). Var olan karakterin sesi DEĞİŞMEZ.
 */
export function mergeCast(lib: Library, bookId: string, segments: ScriptSegment[]): Library {
  return mapBook(lib, bookId, (b) => {
    const cast = [...(b.cast ?? [])];
    const narrator = b.narratorVoice ?? DEFAULT_NARRATOR;
    for (const seg of segments) {
      if (isNarrator(seg.speaker) || cast.some((m) => sameName(m.name, seg.speaker))) continue;
      const pool = VOICES.filter((v) => seg.gender === 'unknown' || v.gender === seg.gender);
      const uses = (id: string) => cast.filter((m) => m.voice === id).length + (id === narrator ? 0.5 : 0);
      const voice = pool.reduce((best, v) => (uses(v.id) < uses(best.id) ? v : best), pool[0]).id;
      cast.push({ name: seg.speaker.trim(), gender: seg.gender, voice });
    }
    return cast.length === (b.cast?.length ?? 0) ? b : { ...b, cast };
  });
}

export const setCastVoice = (lib: Library, bookId: string, name: string, voice: string) =>
  mapBook(lib, bookId, (b) => ({
    ...b,
    cast: (b.cast ?? []).map((m) => (sameName(m.name, name) ? { ...m, voice } : m)),
  }));

export const setNarratorVoice = (lib: Library, bookId: string, voice: string) =>
  mapBook(lib, bookId, (b) => ({ ...b, narratorVoice: voice }));

export function deletePage(lib: Library, pageId: string): [Library, string[]] {
  const loc = locatePage(lib, pageId);
  const page = lib.pages[pageId];
  if (!loc || !page) return [lib, []];
  const next = mapBook(lib, loc.book.id, (b) =>
    mapSection(b, loc.section.id, (s) => ({ ...s, pageIds: s.pageIds.filter((id) => id !== pageId) }))
  );
  const pages = { ...next.pages };
  delete pages[pageId];
  return [{ ...next, pages }, page.imageId ? [page.imageId] : []];
}
