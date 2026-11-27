// Kütüphane: dersler (kitaplar) listesi.
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Btn, ui } from '../components/ui';
import { useLibrary } from '../library/LibraryContext';
import { addBook, bookPageCount, deleteBook, moveBook, renameBook } from '../library/model';
import type { Navigate } from '../navigation';
import { confirmAsync } from '../utils/confirm';
import { useVocab } from '../vocab/VocabContext';

export default function LibraryScreen({ nav }: { nav: Navigate }) {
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

  return (
    <ScrollView style={ui.root} contentContainerStyle={ui.container}>
      <Text style={ui.title}>Ders notlarım</Text>
      <Text style={ui.subtitle}>Her ders bir kitap; içinde konu bölümleri ve sayfalar.</Text>
      {!!saveError && <Text style={ui.error}>{saveError}</Text>}

      <View style={ui.row}>
        <Btn primary label="📷 Not ekle (fotoğraf / PDF)" onPress={() => nav({ name: 'import' })} />
        <Btn label={`📖 Sözlüğüm (${learningCount})`} onPress={() => nav({ name: 'vocab' })} />
      </View>

      {!ready ? (
        <ActivityIndicator />
      ) : lib.books.length === 0 ? (
        <Text style={ui.hint}>Henüz ders yok. Aşağıdan ilk dersini ekle.</Text>
      ) : (
        lib.books.map((b, i) => {
          const count = bookPageCount(b);
          return (
            <View key={b.id} style={ui.card}>
              {editing === b.id ? (
                <View style={ui.rowCenter}>
                  <TextInput
                    style={[ui.input, { flex: 1 }]}
                    value={editTitle}
                    onChangeText={setEditTitle}
                    autoFocus
                    onSubmitEditing={() => {
                      update((l) => renameBook(l, b.id, editTitle));
                      setEditing(null);
                    }}
                  />
                  <Btn
                    small
                    label="Kaydet"
                    onPress={() => {
                      update((l) => renameBook(l, b.id, editTitle));
                      setEditing(null);
                    }}
                  />
                </View>
              ) : (
                <Pressable onPress={() => nav({ name: 'book', bookId: b.id })}>
                  <Text style={{ fontSize: 18, fontWeight: '700' }}>📘 {b.title}</Text>
                  <Text style={ui.hint}>
                    {b.sections.length} bölüm · {count} sayfa
                  </Text>
                </Pressable>
              )}
              <View style={ui.row}>
                <Btn small label="Aç" onPress={() => nav({ name: 'book', bookId: b.id })} />
                <Btn small label="▲" disabled={i === 0} onPress={() => update((l) => moveBook(l, b.id, -1))} />
                <Btn
                  small
                  label="▼"
                  disabled={i === lib.books.length - 1}
                  onPress={() => update((l) => moveBook(l, b.id, 1))}
                />
                <Btn
                  small
                  label="✏️ Adını değiştir"
                  onPress={() => {
                    setEditing(b.id);
                    setEditTitle(b.title);
                  }}
                />
                <Btn
                  small
                  danger
                  label="Sil"
                  onPress={async () => {
                    const ok = await confirmAsync(
                      `"${b.title}" dersi ve içindeki ${count} sayfa kalıcı olarak silinsin mi?`
                    );
                    if (ok) update((l) => deleteBook(l, b.id));
                  }}
                />
              </View>
            </View>
          );
        })
      )}

      <View style={ui.card}>
        <Text style={ui.label}>Yeni ders</Text>
        <View style={ui.rowCenter}>
          <TextInput
            style={[ui.input, { flex: 1 }]}
            value={newTitle}
            onChangeText={setNewTitle}
            placeholder="ör. Biyoloji 101"
            onSubmitEditing={create}
          />
          <Btn label="+ Ekle" onPress={create} disabled={!newTitle.trim()} />
        </View>
      </View>

      <Pressable onPress={() => nav({ name: 'import' })}>
        <Text style={[ui.hint, ui.link]}>⚙️ OCR ayarları ve sunucu durumu: "Not ekle" ekranında</Text>
      </Pressable>
    </ScrollView>
  );
}
