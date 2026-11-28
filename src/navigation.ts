// Basit ekran yönetimi (Expo Router yok): App.tsx bu durumu tutar.
export type Route =
  | { name: 'library' }
  | { name: 'book'; bookId: string }
  | { name: 'page'; pageId: string }
  | { name: 'vocab' }
  | { name: 'settings' }
  /** OCR ile sayfa ekleme; hedef verilirse kayıt orada önseçili gelir */
  | { name: 'import'; bookId?: string; sectionId?: string };

export type Navigate = (r: Route) => void;
