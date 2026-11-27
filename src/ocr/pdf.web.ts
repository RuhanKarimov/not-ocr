// PDF → sayfalar. pdf.js CDN'den ESM olarak yüklenir (Metro'ya girmesin diye npm paketi yok).
// Metin katmanı olan sayfanın metni doğrudan alınır; olmayan (taranmış) sayfa görsele çevrilip OCR'a gider.
import type { PdfPage } from './pdf';

const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/build/';
/** Sayfada bundan az harf varsa metin katmanı yok sayılır */
const MIN_TEXT_CHARS = 30;
/** Taranmış sayfaları görsele çevirirken ölçek (72 dpi × 2.5 ≈ 180 dpi) */
const RENDER_SCALE = 2.5;

let libPromise: Promise<any> | null = null;
function loadPdfJs(): Promise<any> {
  if (!libPromise) {
    // new Function: bundler bu dinamik import'u çözmeye çalışmasın
    const imp = new Function('u', 'return import(u)') as (u: string) => Promise<any>;
    libPromise = imp(PDFJS + 'pdf.min.mjs').then((lib) => {
      lib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.mjs';
      return lib;
    });
    libPromise.catch(() => (libPromise = null));
  }
  return libPromise;
}

function pageText(content: { items: any[] }): string {
  let out = '';
  for (const it of content.items) {
    if (typeof it.str !== 'string') continue;
    out += it.str;
    if (it.hasEOL) out += '\n';
    else if (it.str && !out.endsWith(' ')) out += ' ';
  }
  return out.replace(/[ \t]+\n/g, '\n').trim();
}

export async function expandPdf(file: File): Promise<PdfPage[]> {
  const lib = await loadPdfJs();
  const task = lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    return await readPages(await task.promise, file.name);
  } finally {
    task.destroy();
  }
}

async function readPages(doc: any, fileName: string): Promise<PdfPage[]> {
  const base = fileName.replace(/\.pdf$/i, '');
  const pages: PdfPage[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const name = doc.numPages > 1 ? `${base} – s.${n}` : base;
    const text = pageText(await page.getTextContent());
    if (text.replace(/\s/g, '').length >= MIN_TEXT_CHARS) {
      pages.push({ name, text });
      continue;
    }
    const vp = page.getViewport({ scale: RENDER_SCALE });
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(vp.width);
    canvas.height = Math.ceil(vp.height);
    await page.render({ canvas, viewport: vp }).promise;
    const blob: Blob | null = await new Promise((r) => canvas.toBlob(r, 'image/png'));
    if (blob) pages.push({ name, uri: URL.createObjectURL(blob) });
  }
  return pages;
}
