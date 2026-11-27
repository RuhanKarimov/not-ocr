// Mobil yer tutucu. Web'de pdf.web.ts yüklenir.

/** Metin katmanı varsa text, yoksa OCR'a gidecek görselin uri'si dolu olur */
export interface PdfPage {
  name: string;
  text?: string;
  uri?: string;
}

export async function expandPdf(_file: unknown): Promise<PdfPage[]> {
  throw new Error('PDF yükleme şimdilik sadece web sürümünde var');
}
