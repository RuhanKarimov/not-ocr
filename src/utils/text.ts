const LETTER = 'A-Za-zÇĞİÖŞÜçğıöşüÂâÎîÛû';
const HYPHEN_BREAK = new RegExp(`([${LETTER}])-\\n([a-zçğıöşüâîû])`, 'g');

/** Ligatür düşmesiyle oluşan, İngilizcede kelime olmayan sık hatalar → doğrusu */
const LIGATURE_FIX: Record<string, string> = {
  fve: 'five', frst: 'first', fnd: 'find', fnds: 'finds', fnal: 'final', fnally: 'finally', fne: 'fine',
  fnish: 'finish', fnished: 'finished', fgure: 'figure', fle: 'file', fles: 'files', flm: 'film', flms: 'films',
  fsh: 'fish', feld: 'field', ofce: 'office', ofcer: 'officer', difcult: 'difficult', efcient: 'efficient',
  profle: 'profile', confdent: 'confident', frefghter: 'firefighter', fghter: 'fighter',
};
const LIGATURE_RE = new RegExp(`\\b(${Object.keys(LIGATURE_FIX).join('|')})\\b`, 'gi');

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

  // Basılı İngilizce metinde Tesseract tek başına "I" zamirini sık sık "|" okur
  t = t.replace(/(^|[\s"“])\|(?=[\s'’])/gm, '$1I');
  // Basılı yazıdaki "fi/fl" bitişik harfi (ligatür) OCR'da düşer: five → fve, first → frst
  t = t.replace(LIGATURE_RE, (w) => {
    const fixed = LIGATURE_FIX[w.toLowerCase()];
    return w[0] === w[0].toUpperCase() ? fixed[0].toUpperCase() + fixed.slice(1) : fixed;
  });
  t = t.replace(/\b([a-z]{4,}i)fc(s?)\b/g, '$1fic$2'); // specifc, scientifc → specific, scientific

  if (mergeLines) {
    t = t.replace(HYPHEN_BREAK, '$1$2');
    // paragraf içi satır sonlarını birleştir; madde ve diyalog satırları ayrı kalsın
    const lines = t.split('\n');
    const out: string[] = [];
    for (const line of lines) {
      const prev = out[out.length - 1];
      if (prev != null && prev.trim() && line.trim() && !keepBreak(prev, line)) out[out.length - 1] = `${prev} ${line.trim()}`;
      else out.push(line);
    }
    t = out.join('\n');
  }

  return t
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

/**
 * Satır sonu korunmalı mı: madde (•), diyalog satırı (- / — / tırnak ile başlayan),
 * konuşmacı etiketi ("Tom:", "A:") ya da önceki satır ":" ile bitiyorsa ("A bunu dedi (erkek):").
 */
function keepBreak(prev: string, line: string): boolean {
  const l = line.trimStart();
  const p = prev.trim();
  return (
    isDialogueStart(l) ||
    /:\s*$/.test(p) ||
    // replik cümleyle bittiyse sonraki satır (anlatım) repliğe eklenmesin
    (isDialogueStart(p) && /[.!?"”’]$/.test(p)) ||
    // kısa, noktalamasız satır + büyük harfle başlayan satır: başlık
    (p.length < 50 && !/[.,;:!?"”’-]$/.test(p) && /^[A-ZÇĞİÖŞÜ0-9]/.test(l))
  );
}

/** Madde, tire/tırnakla başlayan replik ya da "Tom:" / "A (erkek):" gibi konuşmacı etiketi */
const isDialogueStart = (l: string) =>
  /^(• |[-–—―"“‘'])/.test(l) || /^[A-ZÇĞİÖŞÜ][\p{L}.' -]{0,24}(\([^)]{1,20}\))?\s*:/u.test(l);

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
