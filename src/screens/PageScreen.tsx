// Sayfa okuma: kitap gibi önceki/sonraki, kelimeye dokununca anlam, asıl fotoğraf, metni düzenleme.
import React, { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { TappableText, WordPanel } from '../components/TappableText';
import { Btn, ui } from '../components/ui';
import { useWordLookup } from '../dictionary/useWordLookup';
import { imageUri } from '../library/db';
import { useLibrary } from '../library/LibraryContext';
import { bookPageOrder, locatePage, updatePage } from '../library/model';
import type { Navigate } from '../navigation';

export default function PageScreen({ pageId, nav }: { pageId: string; nav: Navigate }) {
  const { lib, update } = useLibrary();
  const page = lib.pages[pageId];
  const loc = locatePage(lib, pageId);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [showImage, setShowImage] = useState(false);
  const [img, setImg] = useState<string | undefined>();
  const { lookup, lookupWord, closeLookup } = useWordLookup();

  // sayfa değişince durumları sıfırla
  useEffect(() => {
    setEditing(false);
    closeLookup();
    setImg(undefined);
    if (page?.imageId) imageUri(page.imageId).then(setImg).catch(() => setImg(undefined));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageId]);

  if (!page || !loc) {
    return (
      <View style={[ui.root, ui.container]}>
        <Text>Sayfa bulunamadı.</Text>
        <Btn label="‹ Dersler" onPress={() => nav({ name: 'library' })} />
      </View>
    );
  }

  const order = bookPageOrder(loc.book);
  const idx = order.indexOf(pageId);
  const prev = order[idx - 1];
  const next = order[idx + 1];
  const go = (id?: string) => id && nav({ name: 'page', pageId: id });

  const saveEdit = () => {
    update((l) => updatePage(l, pageId, { text: draft }));
    setEditing(false);
  };

  const pager = (
    <View style={[ui.rowCenter, { justifyContent: 'space-between' }]}>
      <Btn small label="‹ Önceki" disabled={!prev} onPress={() => go(prev)} />
      <Text style={ui.hint}>
        Sayfa {idx + 1} / {order.length}
      </Text>
      <Btn small label="Sonraki ›" disabled={!next} onPress={() => go(next)} />
    </View>
  );

  return (
    <View style={ui.root}>
      <ScrollView style={ui.root} contentContainerStyle={ui.container}>
        <Pressable onPress={() => nav({ name: 'book', bookId: loc.book.id })}>
          <Text style={ui.link}>‹ {loc.book.title} (içindekiler)</Text>
        </Pressable>
        <Text style={{ fontSize: 15, color: '#555' }}>
          {loc.book.sections.indexOf(loc.section) + 1}. {loc.section.title}
        </Text>
        {pager}

        <View style={ui.card}>
          <View style={ui.row}>
            {editing ? (
              <>
                <Btn small primary label="Kaydet" onPress={saveEdit} />
                <Btn small label="Vazgeç" onPress={() => setEditing(false)} />
              </>
            ) : (
              <Btn
                small
                label="✏️ Düzenle"
                onPress={() => {
                  closeLookup();
                  setDraft(page.text);
                  setEditing(true);
                }}
              />
            )}
            {!!page.imageId && (
              <Btn
                small
                label={showImage ? 'Fotoğrafı gizle' : '🖼 Fotoğrafı göster'}
                onPress={() => setShowImage((x) => !x)}
              />
            )}
          </View>

          {showImage && !!img && (
            <Image source={{ uri: img }} style={{ width: '100%', height: 480 }} resizeMode="contain" />
          )}

          {editing ? (
            <TextInput style={ui.textArea} multiline value={draft} onChangeText={setDraft} />
          ) : page.text ? (
            <View style={ui.readBox}>
              <TappableText
                text={page.text}
                selectedStart={lookup?.itemId === pageId ? lookup.start : undefined}
                onWord={(w, start) => lookupWord(pageId, page.text, w, start)}
              />
            </View>
          ) : (
            <Text style={ui.hint}>Bu sayfada metin yok.</Text>
          )}
          <Text style={ui.hint}>
            Kaynak: {page.sourceName}
            {page.engine ? ` · ${page.engine}` : ''}
            {page.confidence != null ? ` · güven %${Math.round(page.confidence)}` : ''}
          </Text>
        </View>

        {pager}
        {lookup && <View style={{ height: 180 }} />}
      </ScrollView>

      {lookup && (
        <View style={ui.sheet}>
          <WordPanel
            lookup={lookup}
            onClose={closeLookup}
            onRetry={() => lookupWord(pageId, page.text, lookup.word, lookup.start)}
            pageId={pageId}
          />
        </View>
      )}
    </View>
  );
}
