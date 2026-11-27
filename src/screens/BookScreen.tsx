// Ders (kitap) ekranı = içindekiler: bölümler sırayla, sayfalar kitap boyunca numaralı.
import React, { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Btn, Chip, ui } from '../components/ui';
import { useLibrary } from '../library/LibraryContext';
import {
  addSection,
  bookPageCount,
  deletePage,
  deleteSection,
  movePage,
  movePageTo,
  moveSection,
  pageTitle,
  renameBook,
  renameSection,
} from '../library/model';
import type { Navigate } from '../navigation';
import { confirmAsync } from '../utils/confirm';

export default function BookScreen({ bookId, nav }: { bookId: string; nav: Navigate }) {
  const { lib, update } = useLibrary();
  const book = lib.books.find((b) => b.id === bookId);
  const [newSection, setNewSection] = useState('');
  const [editing, setEditing] = useState<string | null>(null); // bölüm id ya da 'book'
  const [editTitle, setEditTitle] = useState('');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [moving, setMoving] = useState<string | null>(null); // taşınan sayfa id

  if (!book) {
    return (
      <View style={[ui.root, ui.container]}>
        <Text>Ders bulunamadı.</Text>
        <Btn label="‹ Dersler" onPress={() => nav({ name: 'library' })} />
      </View>
    );
  }

  const saveTitle = () => {
    if (editing === 'book') update((l) => renameBook(l, book.id, editTitle));
    else if (editing) update((l) => renameSection(l, book.id, editing, editTitle));
    setEditing(null);
  };
  const startEdit = (id: string, title: string) => {
    setEditing(id);
    setEditTitle(title);
  };
  const titleEditor = (
    <View style={ui.rowCenter}>
      <TextInput
        style={[ui.input, { flex: 1 }]}
        value={editTitle}
        onChangeText={setEditTitle}
        autoFocus
        onSubmitEditing={saveTitle}
      />
      <Btn small label="Kaydet" onPress={saveTitle} />
    </View>
  );

  const createSection = () => {
    if (!newSection.trim()) return;
    update((l) => addSection(l, book.id, newSection)[0]);
    setNewSection('');
  };

  let pageNo = 0; // kitap boyunca sayfa numarası

  return (
    <ScrollView style={ui.root} contentContainerStyle={ui.container}>
      <Pressable onPress={() => nav({ name: 'library' })}>
        <Text style={ui.link}>‹ Dersler</Text>
      </Pressable>
      {editing === 'book' ? (
        titleEditor
      ) : (
        <View style={ui.rowCenter}>
          <Text style={[ui.title, { flexShrink: 1 }]}>📘 {book.title}</Text>
          <Btn small label="✏️" onPress={() => startEdit('book', book.title)} />
        </View>
      )}
      <Text style={ui.subtitle}>
        {book.sections.length} bölüm · {bookPageCount(book)} sayfa
      </Text>

      {book.sections.map((s, si) => {
        const isCollapsed = collapsed[s.id];
        const firstNo = pageNo + 1;
        pageNo += s.pageIds.length;
        return (
          <View key={s.id} style={ui.card}>
            {editing === s.id ? (
              titleEditor
            ) : (
              <Pressable onPress={() => setCollapsed((c) => ({ ...c, [s.id]: !c[s.id] }))}>
                <Text style={{ fontSize: 17, fontWeight: '700' }}>
                  {isCollapsed ? '▸' : '▾'} {si + 1}. {s.title}
                </Text>
                <Text style={ui.hint}>
                  {s.pageIds.length} sayfa
                  {s.pageIds.length === 1 && ` · s. ${firstNo}`}
                  {s.pageIds.length > 1 && ` · s. ${firstNo}–${firstNo + s.pageIds.length - 1}`}
                </Text>
              </Pressable>
            )}
            <View style={ui.row}>
              <Btn
                small
                primary
                label="+ Sayfa ekle"
                onPress={() => nav({ name: 'import', bookId: book.id, sectionId: s.id })}
              />
              <Btn small label="▲" disabled={si === 0} onPress={() => update((l) => moveSection(l, book.id, s.id, -1))} />
              <Btn
                small
                label="▼"
                disabled={si === book.sections.length - 1}
                onPress={() => update((l) => moveSection(l, book.id, s.id, 1))}
              />
              <Btn small label="✏️ Adı" onPress={() => startEdit(s.id, s.title)} />
              {book.sections.length > 1 && (
                <Btn
                  small
                  danger
                  label="Sil"
                  onPress={async () => {
                    const ok = await confirmAsync(
                      `"${s.title}" bölümü ve içindeki ${s.pageIds.length} sayfa kalıcı olarak silinsin mi?`
                    );
                    if (ok) update((l) => deleteSection(l, book.id, s.id));
                  }}
                />
              )}
            </View>

            {!isCollapsed &&
              s.pageIds.map((pid, pi) => {
                const no = firstNo + pi;
                const p = lib.pages[pid];
                if (!p) return null;
                return (
                  <View key={pid} style={{ borderTopWidth: 1, borderColor: '#eee', paddingTop: 6, gap: 4 }}>
                    <Pressable onPress={() => nav({ name: 'page', pageId: pid })}>
                      <Text numberOfLines={1}>
                        <Text style={{ color: '#888' }}>s. {no} · </Text>
                        {pageTitle(p)}
                      </Text>
                    </Pressable>
                    <View style={ui.row}>
                      <Btn small label="Oku" onPress={() => nav({ name: 'page', pageId: pid })} />
                      <Btn small label="▲" disabled={pi === 0} onPress={() => update((l) => movePage(l, pid, -1))} />
                      <Btn
                        small
                        label="▼"
                        disabled={pi === s.pageIds.length - 1}
                        onPress={() => update((l) => movePage(l, pid, 1))}
                      />
                      <Btn small label="Taşı…" onPress={() => setMoving(moving === pid ? null : pid)} />
                      <Btn
                        small
                        danger
                        label="Sil"
                        onPress={async () => {
                          if (await confirmAsync(`"${pageTitle(p)}" sayfası kalıcı olarak silinsin mi?`))
                            update((l) => deletePage(l, pid));
                        }}
                      />
                    </View>
                    {moving === pid && (
                      <View style={[ui.card, { backgroundColor: '#f7f9ff' }]}>
                        <Text style={ui.hint}>Hangi bölüme taşınsın? (hedefin sonuna eklenir)</Text>
                        {lib.books.map((tb) => (
                          <View key={tb.id} style={{ gap: 4 }}>
                            <Text style={{ fontWeight: '600' }}>{tb.title}</Text>
                            <View style={ui.row}>
                              {tb.sections.map((ts) => (
                                <Chip
                                  key={ts.id}
                                  small
                                  label={ts.title}
                                  active={tb.id === book.id && ts.id === s.id}
                                  onPress={() => {
                                    update((l) => movePageTo(l, pid, tb.id, ts.id));
                                    setMoving(null);
                                  }}
                                />
                              ))}
                            </View>
                          </View>
                        ))}
                      </View>
                    )}
                  </View>
                );
              })}
            {!isCollapsed && !s.pageIds.length && (
              <Text style={ui.hint}>Bu bölümde henüz sayfa yok.</Text>
            )}
          </View>
        );
      })}

      <View style={ui.card}>
        <Text style={ui.label}>Yeni bölüm (konu başlığı)</Text>
        <View style={ui.rowCenter}>
          <TextInput
            style={[ui.input, { flex: 1 }]}
            value={newSection}
            onChangeText={setNewSection}
            placeholder="ör. 3. Hücre Bölünmesi"
            onSubmitEditing={createSection}
          />
          <Btn label="+ Ekle" onPress={createSection} disabled={!newSection.trim()} />
        </View>
      </View>
    </ScrollView>
  );
}
