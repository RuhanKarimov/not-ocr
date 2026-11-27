// Ana ekran: dersler (kitaplar) listesi.
import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Badge, Btn, Card, EmptyState, Field, Header, IconBtn, ItemRow, Row, Screen, useStyles } from '../components/ui';
import { useLibrary } from '../library/LibraryContext';
import { addBook, bookPageCount, deleteBook, moveBook, renameBook } from '../library/model';
import type { Navigate } from '../navigation';
import { makeStyles, radius, space, useTheme } from '../theme';
import { confirmAsync } from '../utils/confirm';
import { useVocab } from '../vocab/VocabContext';

export default function LibraryScreen({ nav }: { nav: Navigate }) {
  const s = useStyles();
  const ls = useLocal();
  const { c } = useTheme();
  const { lib, ready, saveError, update } = useLibrary();
  const { vocab } = useVocab();
  const learningCount = Object.values(vocab.entries).filter((e) => e.status === 'learning').length;
  const [newTitle, setNewTitle] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');

  const create = () => {
    if (!newTitle.trim()) return;
    update((l) => addBook(l, newTitle)[0]);
    setNewTitle('');
  };
  const saveRename = (id: string) => {
    update((l) => renameBook(l, id, editTitle));
    setEditing(null);
  };

  return (
    <Screen>
      <Header title="Ders notlarım" subtitle="Her ders bir kitap: konu bölümleri ve sayfalar." />
      {!!saveError && <Text style={s.error}>{saveError}</Text>}

      <Row>
        <Btn variant="primary" icon="add-circle-outline" label="Not ekle" onPress={() => nav({ name: 'import' })} />
        <Btn
          icon="book-outline"
          label={learningCount ? `Sözlüğüm · ${learningCount}` : 'Sözlüğüm'}
          accessibilityLabel={`Sözlüğüm, öğrenmekte olduğun ${learningCount} kelime`}
          onPress={() => nav({ name: 'vocab' })}
        />
      </Row>

      {!ready ? (
        <ActivityIndicator color={c.primary} />
      ) : lib.books.length === 0 ? (
        <Card>
          <EmptyState
            icon="library-outline"
            title="Henüz ders yok"
            text="Aşağıdan ilk dersini ekle, sonra içine konu bölümleri ve sayfalar koy."
          />
        </Card>
      ) : (
        <View style={{ gap: space.md }}>
          {lib.books.map((b, i) => {
            const count = bookPageCount(b);
            return (
              <Card key={b.id} style={{ padding: space.md }}>
                {editing === b.id ? (
                  <Row wrap={false}>
                    <Field
                      style={{ flex: 1 }}
                      value={editTitle}
                      onChangeText={setEditTitle}
                      autoFocus
                      onSubmitEditing={() => saveRename(b.id)}
                      accessibilityLabel="Ders adı"
                    />
                    <Btn small variant="primary" label="Kaydet" onPress={() => saveRename(b.id)} />
                    <IconBtn icon="close" label="Vazgeç" onPress={() => setEditing(null)} />
                  </Row>
                ) : (
                  <ItemRow
                    main={
                    <Pressable
                      onPress={() => nav({ name: 'book', bookId: b.id })}
                      accessibilityRole="button"
                      accessibilityLabel={`${b.title} dersini aç, ${b.sections.length} bölüm, ${count} sayfa`}
                      style={({ pressed, hovered }: any) => [
                        ls.bookMain,
                        (hovered || pressed) && { opacity: 0.8 },
                      ]}
                    >
                      <View style={ls.bookIcon}>
                        <Ionicons name="book" size={22} color={c.primary} />
                      </View>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={s.h3} numberOfLines={2}>
                          {b.title}
                        </Text>
                        <Row>
                          <Badge label={`${b.sections.length} bölüm`} />
                          <Badge label={`${count} sayfa`} tone={count ? 'primary' : 'muted'} />
                        </Row>
                      </View>
                    </Pressable>
                    }
                    actions={
                    <>
                    <IconBtn icon="chevron-up" label="Yukarı taşı" disabled={i === 0} onPress={() => update((l) => moveBook(l, b.id, -1))} />
                    <IconBtn
                      icon="chevron-down"
                      label="Aşağı taşı"
                      disabled={i === lib.books.length - 1}
                      onPress={() => update((l) => moveBook(l, b.id, 1))}
                    />
                    <IconBtn
                      icon="create-outline"
                      label="Adını değiştir"
                      onPress={() => {
                        setEditing(b.id);
                        setEditTitle(b.title);
                      }}
                    />
                    <IconBtn
                      icon="trash-outline"
                      tone="danger"
                      label="Dersi sil"
                      onPress={async () => {
                        if (await confirmAsync(`"${b.title}" dersi ve içindeki ${count} sayfa kalıcı olarak silinsin mi?`))
                          update((l) => deleteBook(l, b.id));
                      }}
                    />
                    </>
                    }
                  />
                )}
              </Card>
            );
          })}
        </View>
      )}

      <Card>
        <Text style={s.label}>Yeni ders</Text>
        <Row wrap={false}>
          <Field
            style={{ flex: 1 }}
            value={newTitle}
            onChangeText={setNewTitle}
            placeholder="ör. Biyoloji 101"
            onSubmitEditing={create}
            accessibilityLabel="Yeni ders adı"
          />
          <Btn icon="add" label="Ekle" onPress={create} disabled={!newTitle.trim()} />
        </Row>
      </Card>
    </Screen>
  );
}

const useLocal = makeStyles((c) => ({
  bookMain: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 },
  bookIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.sm,
    backgroundColor: c.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
