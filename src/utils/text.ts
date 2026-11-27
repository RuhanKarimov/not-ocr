const LETTER = 'A-Za-zÇĞİÖŞÜçğıöşüÂâÎîÛû';
const HYPHEN_BREAK = new RegExp(`([${LETTER}])-\\n([a-zçğıöşüâîû])`, 'g');

/**
 * OCR çıktısını temizler.
 * mergeLines=true: satır sonunda bölünmüş kelimeleri birleştirir (infor-\nmation -> information)
 * ve paragraf içindeki tek satır sonlarını boşluğa çevirir (boş satırlar paragraf olarak kalır).
 */
export function cleanText(raw: string, mergeLines: boolean): string {
  let t = raw
    .replace(/\r\n?/g, '\n')
    .replace(/­/g, '') // yumuşak tire
    .replace(/[ \t]+\n/g, '\n')
    // Tesseract madde imini (•) sık sık « + * © gibi okur: satır başında tek işaret + boşluk → •
    .replace(/^[ \t]*[«»•·●▪◦©®¢*+][ \t]+/gm, '• ');

  if (mergeLines) {
    t = t.replace(HYPHEN_BREAK, '$1$2');
    // madde satırları ayrı kalsın
    t = t.replace(/([^\n])\n(?!\n|• )/g, '$1 ');
  }

  return t
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

/** start konumundaki kelimeyi içeren cümleyi döndürür (anlam bağlamı için). */
export function sentenceAt(text: string, start: number): string {
  const before = text.slice(0, start);
  const after = text.slice(start);
  const b = Math.max(before.search(/[.!?]\s[^.!?]*$/) + 1, before.lastIndexOf('\n\n') + 1, 0);
  const endM = after.search(/[.!?](\s|$)|\n\n/);
  const e = endM === -1 ? text.length : start + endM + 1;
  return text.slice(b, e).replace(/\s+/g, ' ').trim().slice(0, 400);
}

/** Kelimeye dokunma özelliği için: metni kelime / ara-metin parçalarına böler. */
export function tokenize(text: string): { t: string; word: boolean }[] {
  const re = new RegExp(`[${LETTER}]+(?:['’-][${LETTER}]+)*`, 'g');
  const out: { t: string; word: boolean }[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push({ t: text.slice(last, m.index), word: false });
    out.push({ t: m[0], word: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ t: text.slice(last), word: false });
  return out;
}
