// Ders fotoğraflarını yapay zekâya/PDF'e hazırlama: uzun kenar ~1568 px JPEG base64 (Claude'un önerdiği boyut)
import { imageUri } from '../library/db';
import type { Page } from '../library/model';
import { getJpegBase64 } from '../ocr/image';

export async function photosBase64(pages: Page[], maxSide = 1568): Promise<string[]> {
  const out: string[] = [];
  for (const p of pages) {
    if (!p.imageId) continue;
    const uri = await imageUri(p.imageId);
    if (uri) out.push(await getJpegBase64({ uri }, maxSide));
  }
  return out;
}

/** Fotoğrafları sayfa sayfa içeren HTML (PDF'e çevrilmek ya da yazdırılmak için) */
export function photosHtml(title: string, images: string[]): string {
  const esc = (t: string) => t.replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[ch]!);
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title>
<style>@page{margin:10mm}body{margin:0;font-family:sans-serif}
.p{page-break-after:always;text-align:center}.p:last-child{page-break-after:auto}
img{max-width:100%;max-height:260mm;object-fit:contain}h1{font-size:16px;margin:0 0 6px}</style></head><body>
${images.map((b, i) => `<div class="p">${i === 0 ? `<h1>${esc(title)}</h1>` : ''}<img src="data:image/jpeg;base64,${b}"></div>`).join('\n')}
</body></html>`;
}
