// Sayfa okuma: kitap gibi önceki/sonraki, kelimeye dokununca anlam, asıl fotoğraf, metni düzenleme.
import React, { useEffect, useState } from 'react';
import { Image, Text, TextInput, View } from 'react-native';
import { TappableText, WordPanel } from '../components/TappableText';
import { Btn, Card, EmptyState, Header, Row, Screen, useStyles } from '../components/ui';
import { useWordLookup } from '../dictionary/useWordLookup';
import { imageUri } from '../library/db';
import { useLibrary } from '../library/LibraryContext';
import { bookPageOrder, locatePage, updatePage } from '../library/model';
import type { Navigate } from '../navigation';
import { MAX_WIDTH, makeStyles, space } from '../theme';

export default function PageScreen({ pageId, nav }: { pageId: string; nav: Navigate }) {
  const s = useStyles();
  const ps = useLocal();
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
      <Screen>
        <EmptyState
          icon="alert-circle-outline"
          title="Sayfa bulunamadı"
          action={<Btn label="Derslere dön" onPress={() => nav({ name: 'library' })} />}
        />
      </Screen>
    );
  }

  const order = bookPageOrder(loc.book);
  const idx = order.indexOf(pageId);
  const prev = order[idx - 1];
  const next = order[idx + 1];
  const go = (id?: string) => id && nav({ name: 'page', pageId: id });
  const secNo = loc.book.sections.indexOf(loc.section) + 1;

  const saveEdit = () => {
    update((l) => updatePage(l, pageId, { text: draft }));
    setEditing(false);
  };

  // Alt çubuk: sayfa çevirme her zaman görünür; kelime kartı açıksa onun üstünde durur
  const footer = (
    <View style={s.sheetWrap}>
      <View style={[s.sheet, { gap: space.sm }]}>
        {lookup && (
          <WordPanel
            lookup={lookup}
            onClose={closeLookup}
            onRetry={() => lookupWord(pageId, page.text, lookup.word, lookup.start)}
            pageId={pageId}
          />
        )}
        <View style={ps.pager}>
          <Btn small icon="chevron-back" label="Önceki" disabled={!prev} onPress={() => go(prev)} />
          <Text style={s.caption} accessibilityLiveRegion="polite">
            Sayfa {idx + 1} / {order.length}
          </Text>
          <Btn small iconRight="chevron-forward" label="Sonraki" disabled={!next} onPress={() => go(next)} />
        </View>
      </View>
    </View>
  );

  return (
    <Screen footer={footer}>
      <Header
        back={{ label: loc.book.title, onPress: () => nav({ name: 'book', bookId: loc.book.id }) }}
        title={`${secNo}. ${loc.section.title}`}
        subtitle={`Sayfa ${idx + 1} · ${page.sourceName}${page.confidence != null ? ` · OCR güveni %${Math.round(page.confidence)}` : ''}`}
      />

      <Row>
        {editing ? (
          <>
            <Btn small variant="primary" icon="checkmark" label="Kaydet" onPress={saveEdit} />
            <Btn small label="Vazgeç" onPress={() => setEditing(false)} />
          </>
        ) : (
          <Btn
            small
            icon="create-outline"
            label="Düzenle"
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
            icon={showImage ? 'eye-off-outline' : 'image-outline'}
            label={showImage ? 'Fotoğrafı gizle' : 'Fotoğrafı göster'}
            onPress={() => setShowImage((x) => !x)}
          />
        )}
      </Row>

      {showImage && !!img && (
        <Card style={{ padding: space.sm }}>
          <Image
            source={{ uri: img }}
            style={{ width: '100%', aspectRatio: 0.75 }}
            resizeMode="contain"
            accessibilityLabel="Sayfanın asıl fotoğrafı"
          />
        </Card>
      )}

      {editing ? (
        <TextInput style={s.textArea} multiline value={draft} onChangeText={setDraft} accessibilityLabel="Sayfa metni" />
      ) : page.text ? (
        <Card style={ps.paper}>
          <TappableText
            reading
            text={page.text}
            selectedStart={lookup?.itemId === pageId ? lookup.start : undefined}
            onWord={(w, start) => lookupWord(pageId, page.text, w, start)}
          />
        </Card>
      ) : (
        <EmptyState icon="document-outline" title="Bu sayfada metin yok" text="Düzenle ile metin ekleyebilirsin." />
      )}

      {!editing && !!page.text && (
        <Text style={[s.caption, { textAlign: 'center' }]}>
          Anlamını görmek için bir kelimeye dokun. Altı noktalı kelimeler sözlüğünde.
        </Text>
      )}
      {/* alttaki sabit çubuk ve kart içeriği örtmesin */}
      <View style={{ height: lookup ? 260 : 72 }} />
    </Screen>
  );
}

const useLocal = makeStyles((c) => ({
  paper: { paddingVertical: space.xl, paddingHorizontal: space.xl },
  pager: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 12,
    padding: space.xs,
    paddingHorizontal: space.sm,
    maxWidth: MAX_WIDTH,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
}));
