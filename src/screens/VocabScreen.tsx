// Sözlüğüm: kaydedilen kelimeler; her kelimenin anlamları ve görüldüğü cümleler.
import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Badge, Btn, Card, Chip, EmptyState, Field, Header, IconBtn, Row, Screen, Segmented, useStyles } from '../components/ui';
import { useToast } from '../components/Toast';
import { useLibrary } from '../library/LibraryContext';
import type { Navigate } from '../navigation';
import { ff, font, icon, makeStyles, radius, space, useTheme } from '../theme';
import { confirmAsync } from '../utils/confirm';
import { deleteEntry, deleteSense, setStatus, type VocabEntry } from '../vocab/model';
import { useVocab } from '../vocab/VocabContext';

type Filter = 'learning' | 'known' | 'all';
type Sort = 'recent' | 'az';

/** Cümlede kelimeyi kalın göster */
function Highlight({ sentence, form }: { sentence: string; form: string }) {
  const i = sentence.toLowerCase().indexOf(form.toLowerCase());
  if (!form || i < 0) return <Text>{sentence}</Text>;
  return (
    <Text>
      {sentence.slice(0, i)}
      <Text style={{ fontFamily: ff.readSemi }}>{sentence.slice(i, i + form.length)}</Text>
      {sentence.slice(i + form.length)}
    </Text>
  );
}

export default function VocabScreen({ nav }: { nav: Navigate }) {
  const s = useStyles();
  const vs = useLocal();
  const { c } = useTheme();
  const { vocab, update } = useVocab();
  const toast = useToast();
  const { lib } = useLibrary();
  const [filter, setFilter] = useState<Filter>('learning');
  const [sort, setSort] = useState<Sort>('recent');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);

  const all = Object.values(vocab.entries);
  const counts = {
    learning: all.filter((e) => e.status === 'learning').length,
    known: all.filter((e) => e.status === 'known').length,
  };
  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return all
      .filter((e) => filter === 'all' || e.status === filter)
      .filter(
        (e) =>
          !term ||
          e.lemma.includes(term) ||
          e.forms.some((f) => f.includes(term)) ||
          e.senses.some((x) => x.definition.toLowerCase().includes(term))
      )
      .sort((a, b) => (sort === 'az' ? a.lemma.localeCompare(b.lemma) : b.updatedAt - a.updatedAt));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vocab, filter, sort, q]);

  const source = (pageId?: string) => {
    if (!pageId || !lib.pages[pageId]) return null;
    for (const b of lib.books)
      for (const sec of b.sections) if (sec.pageIds.includes(pageId)) return `${b.title} › ${sec.title}`;
    return null;
  };

  const renderEntry = (e: VocabEntry) => {
    const isOpen = open === e.lemma;
    const ctxCount = e.senses.reduce((n, x) => n + x.contexts.length, 0);
    return (
      <Card key={e.lemma} style={{ padding: 0, gap: 0 }}>
        <Pressable
          onPress={() => setOpen(isOpen ? null : e.lemma)}
          accessibilityRole="button"
          accessibilityState={{ expanded: isOpen }}
          accessibilityLabel={`${e.lemma}, ${e.senses.length} anlam`}
          style={({ hovered }: any) => [vs.entryHead, hovered && { backgroundColor: c.cardAlt }]}
        >
          <View style={{ flex: 1, gap: 2 }}>
            <Row>
              <Text style={vs.lemma}>{e.lemma}</Text>
              {e.status === 'known' && <Badge label="öğrendim" tone="success" />}
            </Row>
            <Text style={s.caption} numberOfLines={isOpen ? undefined : 1}>
              {e.senses.length} anlam · {ctxCount} cümle · {e.senses[0]?.definition}
            </Text>
          </View>
          <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={icon.md} color={c.textMuted} />
        </Pressable>

        {isOpen && (
          <View style={vs.entryBody}>
            {e.senses.map((sense, i) => (
              <View key={sense.id} style={vs.sense}>
                <Row wrap={false} style={{ alignItems: 'flex-start' }}>
                  <View style={vs.senseNo}>
                    <Text style={vs.senseNoText}>{i + 1}</Text>
                  </View>
                  <View style={{ flex: 1, gap: space.xs }}>
                    <Row>
                      <Badge label={sense.partOfSpeech} tone="primary" />
                    </Row>
                    <Text style={s.body}>{sense.definition}</Text>
                    <Text style={vs.example}>“{sense.example}”</Text>
                  </View>
                  {e.senses.length > 1 && (
                    <IconBtn
                      icon="trash-outline"
                      tone="danger"
                      label={`${i + 1}. anlamı sil`}
                      onPress={async () => {
                        if (await confirmAsync(`"${e.lemma}" kelimesinin ${i + 1}. anlamı silinsin mi?`))
                          update((v) => deleteSense(v, e.lemma, sense.id));
                      }}
                    />
                  )}
                </Row>
                <View style={vs.contexts}>
                  <Text style={s.caption}>Notlarında geçtiği cümleler</Text>
                  {sense.contexts.map((ctx, ci) => {
                    const src = source(ctx.pageId);
                    return (
                      <View key={ci} style={{ gap: 2 }}>
                        <Text style={vs.ctxText}>
                          <Highlight sentence={ctx.sentence} form={ctx.form} />
                        </Text>
                        {src && (
                          <Pressable
                            onPress={() => nav({ name: 'page', pageId: ctx.pageId! })}
                            accessibilityRole="link"
                            accessibilityLabel={`Sayfaya git: ${src}`}
                            style={vs.srcLink}
                            hitSlop={6}
                          >
                            <Ionicons name="open-outline" size={icon.sm} color={c.primary} />
                            <Text style={[s.caption, s.link]}>{src}</Text>
                          </Pressable>
                        )}
                      </View>
                    );
                  })}
                </View>
              </View>
            ))}
            <Row>
              <Btn
                small
                icon={e.status === 'known' ? 'refresh' : 'checkmark-done'}
                label={e.status === 'known' ? 'Tekrar öğren' : 'Öğrendim'}
                onPress={() => {
                  const known = e.status !== 'known';
                  update((v) => setStatus(v, e.lemma, known ? 'known' : 'learning'));
                  toast(known ? `"${e.lemma}" öğrendiklerine taşındı` : `"${e.lemma}" tekrar öğreniliyor`, known ? 'success' : 'info');
                }}
              />
              <Btn
                small
                variant="danger"
                icon="trash-outline"
                label="Kelimeyi sil"
                onPress={async () => {
                  if (await confirmAsync(`"${e.lemma}" sözlükten silinsin mi?`)) {
                    update((v) => deleteEntry(v, e.lemma));
                    toast('Kelime silindi', 'info');
                  }
                }}
              />
            </Row>
          </View>
        )}
      </Card>
    );
  };

  return (
    <Screen>
      <Header
        back={{ label: 'Dersler', onPress: () => nav({ name: 'library' }) }}
        title="Sözlüğüm"
        subtitle="Okurken kaydettiğin kelimeler. Bir kelimenin her anlamı ayrı tutulur, altında notlarında geçtiği cümleler."
      />

      <Segmented
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'learning', label: `Öğreniyorum · ${counts.learning}` },
          { value: 'known', label: `Öğrendim · ${counts.known}` },
          { value: 'all', label: `Tümü · ${all.length}` },
        ]}
      />
      <Row wrap={false}>
        <Field
          style={{ flex: 1 }}
          icon="search"
          value={q}
          onChangeText={setQ}
          placeholder="Kelime ya da tanımda ara"
          autoCapitalize="none"
          accessibilityLabel="Sözlükte ara"
        />
        <Chip small label="Yeni" active={sort === 'recent'} onPress={() => setSort('recent')} />
        <Chip small label="A–Z" active={sort === 'az'} onPress={() => setSort('az')} />
      </Row>

      {all.length === 0 ? (
        <Card>
          <EmptyState
            icon="book-outline"
            title="Sözlüğün boş"
            text='Bir sayfayı okurken kelimeye dokun, anlam kartında "Sözlüğe ekle"ye bas.'
          />
        </Card>
      ) : list.length === 0 ? (
        <EmptyState icon="search-outline" title="Sonuç yok" text="Bu filtrede ya da aramada kelime yok." />
      ) : (
        <View style={{ gap: space.sm }}>{list.map(renderEntry)}</View>
      )}
    </Screen>
  );
}

const useLocal = makeStyles((c) => ({
  entryHead: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, minHeight: 56 },
  lemma: { fontSize: font.h3 + 2, color: c.text, fontFamily: ff.readSemi },
  entryBody: { paddingHorizontal: space.lg, paddingBottom: space.lg, gap: space.lg },
  sense: { gap: space.sm, paddingTop: space.md, borderTopWidth: 1, borderColor: c.border },
  senseNo: {
    width: 26,
    height: 26,
    borderRadius: radius.pill,
    backgroundColor: c.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  senseNoText: { color: c.primary, fontFamily: ff.bold, fontSize: font.small },
  example: { fontSize: font.small + 1, color: c.textMuted, fontFamily: ff.readItalic, lineHeight: 22 },
  contexts: { marginLeft: 34, padding: space.md, gap: space.sm, borderRadius: radius.sm, backgroundColor: c.cardAlt },
  ctxText: { fontSize: font.small + 1, color: c.text, lineHeight: 22, fontFamily: ff.read },
  srcLink: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' },
}));
