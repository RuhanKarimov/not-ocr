// Sözlüğüm: kaydedilen kelimeler; her kelimenin anlamları ve görüldüğü cümleler.
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Btn, Chip, ui } from '../components/ui';
import { useLibrary } from '../library/LibraryContext';
import type { Navigate } from '../navigation';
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
      <Text style={{ fontWeight: '700' }}>{sentence.slice(i, i + form.length)}</Text>
      {sentence.slice(i + form.length)}
    </Text>
  );
}

export default function VocabScreen({ nav }: { nav: Navigate }) {
  const { vocab, update } = useVocab();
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
          e.senses.some((s) => s.definition.toLowerCase().includes(term))
      )
      .sort((a, b) => (sort === 'az' ? a.lemma.localeCompare(b.lemma) : b.updatedAt - a.updatedAt));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vocab, filter, sort, q]);

  const source = (pageId?: string) => {
    if (!pageId || !lib.pages[pageId]) return null;
    for (const b of lib.books)
      for (const s of b.sections)
        if (s.pageIds.includes(pageId)) return `${b.title} › ${s.title}`;
    return null;
  };

  const renderEntry = (e: VocabEntry) => {
    const isOpen = open === e.lemma;
    const ctxCount = e.senses.reduce((n, s) => n + s.contexts.length, 0);
    return (
      <View key={e.lemma} style={ui.card}>
        <Pressable onPress={() => setOpen(isOpen ? null : e.lemma)}>
          <Text style={{ fontSize: 18, fontWeight: '700' }}>
            {isOpen ? '▾' : '▸'} {e.lemma}{' '}
            {e.status === 'known' && <Text style={{ color: '#26a269', fontSize: 14 }}>✓ öğrendim</Text>}
          </Text>
          <Text style={ui.hint}>
            {e.senses.length} anlam · {ctxCount} cümle · {e.senses[0]?.definition}
          </Text>
        </Pressable>

        {isOpen && (
          <View style={{ gap: 10, marginTop: 6 }}>
            {e.senses.map((s, i) => (
              <View key={s.id} style={{ gap: 4, borderLeftWidth: 3, borderColor: '#1a73e8', paddingLeft: 8 }}>
                <Text>
                  <Text style={{ fontWeight: '700' }}>{i + 1}. </Text>
                  <Text style={{ fontStyle: 'italic', color: '#666' }}>{s.partOfSpeech} </Text>
                  {s.definition}
                </Text>
                <Text style={{ fontStyle: 'italic', color: '#444' }}>“{s.example}”</Text>
                <Text style={ui.hint}>Notlarında gördüğün cümleler:</Text>
                {s.contexts.map((c, ci) => {
                  const src = source(c.pageId);
                  return (
                    <View key={ci} style={{ paddingLeft: 6 }}>
                      <Text>
                        • <Highlight sentence={c.sentence} form={c.form} />
                      </Text>
                      {src && (
                        <Pressable onPress={() => nav({ name: 'page', pageId: c.pageId! })}>
                          <Text style={[ui.hint, ui.link]}>↗ {src}</Text>
                        </Pressable>
                      )}
                    </View>
                  );
                })}
                {e.senses.length > 1 && (
                  <Pressable
                    onPress={async () => {
                      if (await confirmAsync(`"${e.lemma}" kelimesinin ${i + 1}. anlamı silinsin mi?`))
                        update((v) => deleteSense(v, e.lemma, s.id));
                    }}
                  >
                    <Text style={[ui.hint, { color: '#c01c28' }]}>Bu anlamı sil</Text>
                  </Pressable>
                )}
              </View>
            ))}
            <View style={ui.row}>
              <Btn
                small
                label={e.status === 'known' ? '↺ Tekrar öğren' : '✓ Öğrendim'}
                onPress={() =>
                  update((v) => setStatus(v, e.lemma, e.status === 'known' ? 'learning' : 'known'))
                }
              />
              <Btn
                small
                danger
                label="Kelimeyi sil"
                onPress={async () => {
                  if (await confirmAsync(`"${e.lemma}" sözlükten silinsin mi?`))
                    update((v) => deleteEntry(v, e.lemma));
                }}
              />
            </View>
          </View>
        )}
      </View>
    );
  };

  return (
    <ScrollView style={ui.root} contentContainerStyle={ui.container}>
      <Pressable onPress={() => nav({ name: 'library' })}>
        <Text style={ui.link}>‹ Dersler</Text>
      </Pressable>
      <Text style={ui.title}>📖 Sözlüğüm</Text>
      <Text style={ui.subtitle}>
        Okurken dokunduğun kelimeler. Bir kelime farklı cümlelerde farklı anlamlarda olabilir; her anlam
        ayrı tutulur.
      </Text>

      <View style={ui.row}>
        <Chip label={`Öğreniyorum (${counts.learning})`} active={filter === 'learning'} onPress={() => setFilter('learning')} />
        <Chip label={`Öğrendim (${counts.known})`} active={filter === 'known'} onPress={() => setFilter('known')} />
        <Chip label={`Tümü (${all.length})`} active={filter === 'all'} onPress={() => setFilter('all')} />
      </View>
      <View style={ui.rowCenter}>
        <TextInput
          style={[ui.input, { flex: 1 }]}
          value={q}
          onChangeText={setQ}
          placeholder="Kelime ya da tanımda ara"
          autoCapitalize="none"
        />
        <Chip small label="Son eklenen" active={sort === 'recent'} onPress={() => setSort('recent')} />
        <Chip small label="A–Z" active={sort === 'az'} onPress={() => setSort('az')} />
      </View>

      {all.length === 0 ? (
        <Text style={ui.hint}>
          Sözlüğün boş. Bir sayfayı okurken kelimeye dokun, anlam kartında "＋ Sözlüğe ekle"ye bas.
        </Text>
      ) : list.length === 0 ? (
        <Text style={ui.hint}>Bu filtrede kelime yok.</Text>
      ) : (
        list.map(renderEntry)
      )}
    </ScrollView>
  );
}
