import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { WordInfo } from '../dictionary/define';
import { tokenize } from '../utils/text';
import { addContext, addSense, findByForm, senseWithSentence, setStatus } from '../vocab/model';
import type { VocabStatus } from '../vocab/model';
import { useVocab } from '../vocab/VocabContext';

/**
 * Metni dokunulabilir kelimelere böler. onWord: kelime + metindeki başlangıç konumu.
 * Sözlükte "öğreniyorum" durumundaki kelimeler altı noktalı çizgiyle işaretlenir
 * (bilinen kelimeler işaretlenmez, dikkat dağıtmasın).
 */
export function TappableText(props: {
  text: string;
  selectedStart?: number;
  onWord: (word: string, start: number) => void;
}) {
  const { forms } = useVocab();
  const parts = useMemo(() => {
    let pos = 0;
    return tokenize(props.text).map((p) => {
      const start = pos;
      pos += p.t.length;
      return { ...p, start };
    });
  }, [props.text]);

  return (
    <Text style={styles.text}>
      {parts.map((p) =>
        p.word ? (
          <Text
            key={p.start}
            onPress={() => props.onWord(p.t, p.start)}
            style={[
              styles.word,
              forms.get(p.t.toLowerCase()) === 'learning' && styles.learning,
              p.start === props.selectedStart && styles.selected,
            ]}
          >
            {p.t}
          </Text>
        ) : (
          <Text key={p.start}>{p.t}</Text>
        )
      )}
    </Text>
  );
}

export interface Lookup {
  itemId: string;
  word: string;
  start: number;
  sentence: string;
  status: 'loading' | 'done' | 'error';
  info?: WordInfo;
  error?: string;
  /** Sözlükteki eşleşen anlam (bu cümlede aynı anlam ya da bu cümle zaten kayıtlı) */
  matchSenseId?: string;
}

/** Seçilen kelimenin anlam kartı. pageId: kütüphane sayfasından açıldıysa (sözlükte kaynak bağlantısı) */
export function WordPanel(props: {
  lookup: Lookup;
  onClose: () => void;
  onRetry: () => void;
  pageId?: string;
}) {
  const { lookup: l } = props;
  return (
    <View style={styles.panel}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
        <Text style={styles.headword}>{l.info?.lemma ?? l.word}</Text>
        {!!l.info && <Text style={styles.pos}>{l.info.part_of_speech}</Text>}
        <Text style={{ flex: 1 }} />
        <Text onPress={props.onClose} style={styles.close}>
          ✕
        </Text>
      </View>
      {l.status === 'loading' && <Text style={styles.muted}>Anlam getiriliyor…</Text>}
      {l.status === 'error' && (
        <Text style={styles.error}>
          {l.error}{' '}
          <Text onPress={props.onRetry} style={styles.link}>
            Tekrar dene
          </Text>
        </Text>
      )}
      {l.status === 'done' && l.info && (
        <>
          <Text style={styles.def}>{l.info.definition}</Text>
          <Text style={styles.example}>“{l.info.example}”</Text>
        </>
      )}
      <Text style={styles.muted} numberOfLines={2}>
        Bağlam: {l.sentence}
      </Text>
      {l.status === 'done' && l.info && <VocabActions lookup={l} info={l.info} pageId={props.pageId} />}
    </View>
  );
}

/** Sözlük durumu + uygun işlem: ekle / yeni anlam ekle / bu cümleyi örnek ekle / öğrendim */
function VocabActions({ lookup: l, info, pageId }: { lookup: Lookup; info: WordInfo; pageId?: string }) {
  const { vocab, update } = useVocab();
  const entry = findByForm(vocab, info.lemma) ?? findByForm(vocab, l.word);
  const here = entry && senseWithSentence(entry, l.sentence);
  const matchIdx = entry ? entry.senses.findIndex((s) => s.id === l.matchSenseId) : -1;
  const input = {
    lemma: info.lemma,
    form: l.word,
    partOfSpeech: info.part_of_speech,
    definition: info.definition,
    example: info.example,
    sentence: l.sentence,
    pageId,
  };
  const status = (s: VocabStatus) => entry && update((v) => setStatus(v, entry.lemma, s));

  let note = '';
  let action: { label: string; run: () => void } | null = null;
  if (!entry) {
    action = { label: '＋ Sözlüğe ekle', run: () => update((v) => addSense(v, input)) };
  } else if (here) {
    note = `✓ Bu cümleyle sözlüğünde (${entry.senses.indexOf(here) + 1}. anlam)`;
  } else if (matchIdx >= 0) {
    note = `Bu anlam sözlüğünde var (${matchIdx + 1}. anlam), bu cümle henüz yok.`;
    action = {
      label: '＋ Bu cümleyi örnek olarak ekle',
      run: () => update((v) => addContext(v, entry.lemma, entry.senses[matchIdx].id, { sentence: l.sentence, form: l.word, pageId })),
    };
  } else {
    note = `Sözlüğünde bu kelimenin ${entry.senses.length} anlamı var; bu cümlede farklı bir anlamda.`;
    action = { label: '＋ Yeni anlam olarak ekle', run: () => update((v) => addSense(v, input)) };
  }

  return (
    <View style={styles.vocabRow}>
      {!!note && <Text style={styles.vocabNote}>{note}</Text>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {action && (
          <Pressable onPress={action.run} style={[styles.vbtn, styles.vbtnPrimary]}>
            <Text style={{ color: '#fff', fontWeight: '600' }}>{action.label}</Text>
          </Pressable>
        )}
        {entry && (
          <Pressable
            onPress={() => status(entry.status === 'known' ? 'learning' : 'known')}
            style={styles.vbtn}
          >
            <Text style={{ fontWeight: '600' }}>
              {entry.status === 'known' ? '↺ Tekrar öğren' : '✓ Öğrendim'}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  text: { fontSize: 16, lineHeight: 26, color: '#222' },
  word: {},
  learning: {
    textDecorationLine: 'underline',
    textDecorationStyle: 'dotted',
    textDecorationColor: '#1a73e8',
  },
  selected: { backgroundColor: '#ffe58a', borderRadius: 3 },
  vocabRow: { borderTopWidth: 1, borderColor: '#f0d264', paddingTop: 6, gap: 6 },
  vocabNote: { fontSize: 13, color: '#5a4a00' },
  vbtn: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, backgroundColor: '#f1ecd4' },
  vbtnPrimary: { backgroundColor: '#1a73e8' },
  panel: {
    borderWidth: 1,
    borderColor: '#f0d264',
    backgroundColor: '#fffbea',
    borderRadius: 8,
    padding: 10,
    gap: 4,
  },
  headword: { fontSize: 18, fontWeight: '700' },
  pos: { fontStyle: 'italic', color: '#666' },
  close: { fontSize: 16, color: '#666', paddingHorizontal: 6 },
  def: { fontSize: 15 },
  example: { fontSize: 14, color: '#444', fontStyle: 'italic' },
  muted: { fontSize: 12, color: '#888' },
  error: { fontSize: 13, color: '#c01c28' },
  link: { color: '#1a73e8', fontWeight: '600' },
});
