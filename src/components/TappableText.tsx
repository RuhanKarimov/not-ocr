import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { WordInfo } from '../dictionary/define';
import { tokenize } from '../utils/text';

/** Metni dokunulabilir kelimelere böler. onWord: kelime + metindeki başlangıç konumu. */
export function TappableText(props: {
  text: string;
  selectedStart?: number;
  onWord: (word: string, start: number) => void;
}) {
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
            style={[styles.word, p.start === props.selectedStart && styles.selected]}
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
}

/** Seçilen kelimenin anlam kartı */
export function WordPanel(props: { lookup: Lookup; onClose: () => void; onRetry: () => void }) {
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
    </View>
  );
}

const styles = StyleSheet.create({
  text: { fontSize: 16, lineHeight: 26, color: '#222' },
  word: {},
  selected: { backgroundColor: '#ffe58a', borderRadius: 3 },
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
