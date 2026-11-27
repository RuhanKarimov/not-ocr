// Kişisel sözlük: kelime (sözlük hâli) → anlamlar → her anlamın görüldüğü bağlamlar (cümleler).
// Aynı kelime farklı cümlede farklı anlamda olabilir; o yüzden anlamlar ayrı, bağlamlar anlama bağlı.
// Fonksiyonlar saftır: yeni nesne döndürür.

export type VocabStatus = 'learning' | 'known';

export interface VocabContext {
  /** Kelimenin geçtiği cümle */
  sentence: string;
  /** Cümledeki hâli (running, ran...) */
  form: string;
  /** Kütüphane sayfasından eklendiyse oraya dönmek için */
  pageId?: string;
  addedAt: number;
}

export interface VocabSense {
  id: string;
  partOfSpeech: string;
  definition: string;
  example: string;
  contexts: VocabContext[];
}

export interface VocabEntry {
  /** Anahtar: küçük harfli sözlük hâli */
  lemma: string;
  /** Metinde görülen küçük harfli hâller (okurken işaretlemek için) */
  forms: string[];
  senses: VocabSense[];
  status: VocabStatus;
  createdAt: number;
  updatedAt: number;
}

export interface Vocab {
  version: 1;
  entries: Record<string, VocabEntry>;
}

export const EMPTY_VOCAB: Vocab = { version: 1, entries: {} };

export interface SenseInput {
  lemma: string;
  form: string;
  partOfSpeech: string;
  definition: string;
  example: string;
  sentence: string;
  pageId?: string;
}

let n = 0;
const newId = () => `v_${Date.now().toString(36)}_${(n++).toString(36)}`;
const norm = (s: string) => s.trim().toLowerCase();
const sameSentence = (a: string, b: string) => a.replace(/\s+/g, ' ').trim() === b.replace(/\s+/g, ' ').trim();

/** Metindeki bir kelime (herhangi bir hâli) sözlükte mi? */
export function findByForm(v: Vocab, word: string): VocabEntry | undefined {
  const w = norm(word);
  if (v.entries[w]) return v.entries[w];
  return Object.values(v.entries).find((e) => e.forms.includes(w));
}

/** Okurken işaretlemek için: hâl → durum */
export function formIndex(v: Vocab): Map<string, VocabStatus> {
  const m = new Map<string, VocabStatus>();
  for (const e of Object.values(v.entries)) {
    m.set(e.lemma, e.status);
    for (const f of e.forms) m.set(f, e.status);
  }
  return m;
}

const withForm = (forms: string[], form: string) => {
  const f = norm(form);
  return f && !forms.includes(f) ? [...forms, f] : forms;
};

const put = (v: Vocab, e: VocabEntry): Vocab => ({ ...v, entries: { ...v.entries, [e.lemma]: e } });

/** Yeni anlam olarak ekler (kelime yoksa oluşturur). Durumu "öğreniyorum"a çeker. */
export function addSense(v: Vocab, inp: SenseInput): Vocab {
  const lemma = norm(inp.lemma) || norm(inp.form);
  const now = Date.now();
  const ctx: VocabContext = { sentence: inp.sentence, form: inp.form, pageId: inp.pageId, addedAt: now };
  const sense: VocabSense = {
    id: newId(),
    partOfSpeech: inp.partOfSpeech,
    definition: inp.definition,
    example: inp.example,
    contexts: [ctx],
  };
  const old = v.entries[lemma] ?? findByForm(v, inp.form);
  if (!old) {
    return put(v, {
      lemma,
      forms: withForm([lemma], inp.form),
      senses: [sense],
      status: 'learning',
      createdAt: now,
      updatedAt: now,
    });
  }
  return put(v, {
    ...old,
    forms: withForm(old.forms, inp.form),
    senses: [...old.senses, sense],
    status: 'learning',
    updatedAt: now,
  });
}

/** Var olan bir anlama yeni bağlam (cümle) ekler; aynı cümle zaten varsa değişmez. */
export function addContext(
  v: Vocab,
  lemma: string,
  senseId: string,
  ctx: Omit<VocabContext, 'addedAt'>
): Vocab {
  const e = v.entries[lemma];
  const s = e?.senses.find((x) => x.id === senseId);
  if (!e || !s || s.contexts.some((c) => sameSentence(c.sentence, ctx.sentence))) return v;
  return put(v, {
    ...e,
    forms: withForm(e.forms, ctx.form),
    senses: e.senses.map((x) =>
      x.id === senseId ? { ...x, contexts: [...x.contexts, { ...ctx, addedAt: Date.now() }] } : x
    ),
    updatedAt: Date.now(),
  });
}

/** Bu cümle sözlükte zaten kayıtlı mı? (hangi anlama) */
export function senseWithSentence(e: VocabEntry, sentence: string): VocabSense | undefined {
  return e.senses.find((s) => s.contexts.some((c) => sameSentence(c.sentence, sentence)));
}

export function setStatus(v: Vocab, lemma: string, status: VocabStatus): Vocab {
  const e = v.entries[lemma];
  return e ? put(v, { ...e, status, updatedAt: Date.now() }) : v;
}

/** Anlamı siler; son anlamsa kelime de silinir */
export function deleteSense(v: Vocab, lemma: string, senseId: string): Vocab {
  const e = v.entries[lemma];
  if (!e) return v;
  const senses = e.senses.filter((s) => s.id !== senseId);
  if (!senses.length) return deleteEntry(v, lemma);
  return put(v, { ...e, senses, updatedAt: Date.now() });
}

export function deleteEntry(v: Vocab, lemma: string): Vocab {
  const entries = { ...v.entries };
  delete entries[lemma];
  return { ...v, entries };
}
