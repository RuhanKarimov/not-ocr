import { Ionicons } from '@expo/vector-icons';
import React, { useMemo } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import type { WordInfo } from '../dictionary/define';
import { ff, font, icon, makeStyles, radius, shadow, space, useTheme } from '../theme';
import { useToast } from './Toast';
import { tokenize } from '../utils/text';
import { addContext, addSense, findByForm, senseWithSentence, setStatus } from '../vocab/model';
import { useVocab } from '../vocab/VocabContext';
import { Badge, Btn, IconBtn, Row } from './ui';

/**
 * Metni dokunulabilir kelimelere böler. onWord: kelime + metindeki başlangıç konumu.
 * Sözlükte "öğreniyorum" durumundaki kelimeler altı noktalı çizgiyle işaretlenir
 * (bilinen kelimeler işaretlenmez, dikkat dağıtmasın). reading: serif, okuma boyutu.
 */
export function TappableText(props: {
  text: string;
  selectedStart?: number;
  /** pageY: dokunulan noktanın ekrandaki dikey konumu (kart kelimeyi örtmesin diye kaydırmak için) */
  onWord: (word: string, start: number, pageY?: number) => void;
  reading?: boolean;
  /** okuma yazı boyutu (px) */
  size?: number;
}) {
  const s = useLocal();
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
    <Text
      style={[
        s.text,
        props.reading && s.reading,
        props.reading && props.size ? { fontSize: props.size, lineHeight: Math.round(props.size * 1.75) } : null,
      ]}
      selectable={false}
    >
      {parts.map((p) =>
        p.word ? (
          <Text
            key={p.start}
            onPress={(e) => props.onWord(p.t, p.start, e?.nativeEvent?.pageY)}
            accessibilityRole="button"
            accessibilityHint="Anlamını göster"
            style={[
              forms.get(p.t.toLowerCase()) === 'learning' && s.learning,
              p.start === props.selectedStart && s.selected,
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
  const s = useLocal();
  const { c } = useTheme();
  const { lookup: l } = props;
  return (
    <View style={s.panel} accessibilityLiveRegion="polite">
      <View style={s.panelAccent} />
      <Row wrap={false} style={{ alignItems: 'flex-start' }}>
        <View style={{ flex: 1, gap: 4 }}>
          <Row>
            <Text style={s.headword}>{l.info?.lemma ?? l.word}</Text>
            {!!l.info && <Badge label={l.info.part_of_speech} tone="primary" />}
          </Row>
        </View>
        <IconBtn icon="close" label="Anlam kartını kapat" onPress={props.onClose} />
      </Row>

      {l.status === 'loading' && (
        <Row>
          <ActivityIndicator size="small" color={c.primary} />
          <Text style={s.muted}>Anlam getiriliyor…</Text>
        </Row>
      )}
      {l.status === 'error' && (
        <View style={{ gap: space.sm }}>
          <Text style={s.error}>{l.error}</Text>
          <Btn small icon="refresh" label="Tekrar dene" onPress={props.onRetry} />
        </View>
      )}
      {l.status === 'done' && l.info && (
        <>
          <Text style={s.def}>{l.info.definition}</Text>
          <Text style={s.example}>“{l.info.example}”</Text>
        </>
      )}
      <Text style={s.context} numberOfLines={2}>
        <Text style={{ fontFamily: ff.bold }}>Bu cümlede: </Text>
        {l.sentence}
      </Text>
      {l.status === 'done' && l.info && <VocabActions lookup={l} info={l.info} pageId={props.pageId} />}
    </View>
  );
}

/** Sözlük durumu + uygun işlem: ekle / yeni anlam ekle / bu cümleyi örnek ekle / öğrendim */
function VocabActions({ lookup: l, info, pageId }: { lookup: Lookup; info: WordInfo; pageId?: string }) {
  const s = useLocal();
  const { c } = useTheme();
  const { vocab, update } = useVocab();
  const toast = useToast();
  const entry = findByForm(vocab, info.lemma) ?? findByForm(vocab, l.word);
  const here = entry && senseWithSentence(entry, l.sentence);
  const matchIdx = entry ? entry.senses.findIndex((x) => x.id === l.matchSenseId) : -1;
  const input = {
    lemma: info.lemma,
    form: l.word,
    partOfSpeech: info.part_of_speech,
    definition: info.definition,
    example: info.example,
    sentence: l.sentence,
    pageId,
  };

  let note = '';
  let tone: 'muted' | 'success' | 'primary' | 'warning' = 'muted';
  let action: { label: string; run: () => void } | null = null;
  if (!entry) {
    action = {
      label: 'Sözlüğe ekle',
      run: () => {
        update((v) => addSense(v, input));
        toast(`"${info.lemma}" sözlüğüne eklendi`);
      },
    };
  } else if (here) {
    note = `Bu cümleyle sözlüğünde (${entry.senses.indexOf(here) + 1}. anlam)`;
    tone = 'success';
  } else if (matchIdx >= 0) {
    note = `Bu anlam sözlüğünde var (${matchIdx + 1}. anlam); bu cümle henüz yok.`;
    tone = 'primary';
    action = {
      label: 'Bu cümleyi örnek ekle',
      run: () => {
        update((v) =>
          addContext(v, entry.lemma, entry.senses[matchIdx].id, { sentence: l.sentence, form: l.word, pageId })
        );
        toast('Cümle örnek olarak eklendi');
      },
    };
  } else {
    note = `Sözlüğünde ${entry.senses.length} anlamı var; bu cümlede farklı bir anlamda.`;
    tone = 'warning';
    action = {
      label: 'Yeni anlam olarak ekle',
      run: () => {
        update((v) => addSense(v, input));
        toast(`"${entry.lemma}" için yeni anlam eklendi`);
      },
    };
  }
  const noteColor = { muted: c.textMuted, success: c.success, primary: c.primary, warning: c.warning }[tone];
  const noteIcon = { muted: 'information-circle', success: 'checkmark-circle', primary: 'link', warning: 'git-branch' }[
    tone
  ] as React.ComponentProps<typeof Ionicons>['name'];

  return (
    <View style={s.vocabRow}>
      {!!note && (
        <Row wrap={false} style={{ alignItems: 'flex-start' }}>
          <Ionicons name={noteIcon} size={icon.sm} color={noteColor} style={{ marginTop: 2 }} />
          <Text style={[s.note, { color: noteColor }]}>{note}</Text>
        </Row>
      )}
      <Row>
        {action && <Btn small variant="primary" icon="add" label={action.label} onPress={action.run} />}
        {entry && (
          <Btn
            small
            icon={entry.status === 'known' ? 'refresh' : 'checkmark-done'}
            label={entry.status === 'known' ? 'Tekrar öğren' : 'Öğrendim'}
            onPress={() => {
              const known = entry.status !== 'known';
              update((v) => setStatus(v, entry.lemma, known ? 'known' : 'learning'));
              toast(known ? `"${entry.lemma}" öğrendiklerine taşındı` : `"${entry.lemma}" tekrar öğreniliyor`, known ? 'success' : 'info');
            }}
          />
        )}
      </Row>
    </View>
  );
}

const useLocal = makeStyles((c) => ({
  text: { fontSize: font.body, fontFamily: ff.regular, lineHeight: 26, color: c.text },
  reading: { fontFamily: ff.read, fontSize: font.reading, lineHeight: 32, color: c.paperText },
  learning: {
    textDecorationLine: 'underline',
    textDecorationStyle: 'dotted',
    textDecorationColor: c.learning,
  },
  selected: { backgroundColor: c.highlight, borderRadius: 3 },
  panel: {
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: radius.lg,
    padding: space.lg,
    paddingTop: space.md,
    gap: space.sm,
    overflow: 'hidden',
    ...shadow(c, 3),
  },
  /** kartın üstündeki ince renk şeridi */
  panelAccent: { position: 'absolute', top: 0, left: 0, right: 0, height: 4, backgroundColor: c.primary },
  headword: { fontSize: font.h2 + 2, fontFamily: ff.readSemi, color: c.text },
  def: { fontSize: font.body, fontFamily: ff.medium, color: c.text, lineHeight: 24 },
  example: { fontSize: font.small + 1, fontFamily: ff.readItalic, color: c.textMuted, lineHeight: 22 },
  context: { fontSize: font.caption, fontFamily: ff.regular, color: c.textMuted, lineHeight: 18 },
  muted: { fontSize: font.small, fontFamily: ff.regular, color: c.textMuted },
  error: { fontSize: font.small, fontFamily: ff.medium, color: c.danger },
  vocabRow: { borderTopWidth: 1, borderColor: c.border, paddingTop: space.sm, gap: space.sm },
  note: { flex: 1, fontSize: font.small, fontFamily: ff.medium, lineHeight: 20 },
}));
