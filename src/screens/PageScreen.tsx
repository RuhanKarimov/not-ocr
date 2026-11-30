// Sayfa okuma: kitap gibi önceki/sonraki, kelimeye dokununca anlam, asıl fotoğraf, metni düzenleme.
// Web: ← → sayfa çevirir, Esc anlam kartını kapatır. Yazı boyutu A−/A+ ile ayarlanır ve hatırlanır.
import React, { useEffect, useRef, useState } from 'react';
import { Animated, BackHandler, Image, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { PhotoViewer } from '../components/PhotoViewer';
import Reanimated, { FadeInLeft, FadeInRight } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ListenPanel } from '../components/ListenPanel';
import { TappableText, WordPanel } from '../components/TappableText';
import { useListen } from '../speech/useListen';
import { useToast } from '../components/Toast';
import { Btn, Card, EmptyState, Header, IconBtn, Row, Screen, useStyles } from '../components/ui';
import { useWordLookup } from '../dictionary/useWordLookup';
import { imageUri } from '../library/db';
import { useLibrary } from '../library/LibraryContext';
import { bookPageOrder, deletePage, isNotesBook, isPhotoPage, locatePage, updatePage } from '../library/model';
import { confirmAsync } from '../utils/confirm';
import type { Navigate } from '../navigation';
import { MAX_WIDTH, coverColors, ff, font, makeStyles, motion, radius, shadow, space, useNarrow, useReducedMotion, useTheme } from '../theme';
import { READING_SIZES, loadReading, rememberPage, saveReadingSize } from '../utils/lastRead';

export default function PageScreen({ pageId, nav }: { pageId: string; nav: Navigate }) {
  const s = useStyles();
  const ps = useLocal();
  const { c } = useTheme();
  const toast = useToast();
  const reduced = useReducedMotion();
  const { lib, update } = useLibrary();
  const page = lib.pages[pageId];
  const loc = locatePage(lib, pageId);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [showImage, setShowImage] = useState(false);
  const [viewer, setViewer] = useState<string | null>(null);
  const [img, setImg] = useState<string | undefined>();
  // fotoğrafın gerçek en/boy oranı (tahta fotoğrafları yatay da olabilir)
  const [photoAspect, setPhotoAspect] = useState(0.75);
  useEffect(() => {
    if (img) Image.getSize(img, (w, h) => h && setPhotoAspect(w / h), () => undefined);
  }, [img]);
  const [size, setSize] = useState(() => loadReading().size);
  const { lookup, lookupWord, closeLookup } = useWordLookup();
  const listen = useListen(pageId);
  const [listenOpen, setListenOpen] = useState(false);
  const narrow = useNarrow();
  const insets = useSafeAreaInsets();

  // Kart açılınca dokunulan kelime kartın altında kalmasın: gerekirse sayfayı yukarı kaydır
  // RN 0.88'de ScrollView tipi fonksiyon; örnek (instance) tipine scrollTo için any
  const scrollRef = useRef<any>(null);
  const scrollY = useRef(0);
  const tapY = useRef<number | null>(null);
  const sheetRef = useRef<any>(null); // RN 0.88: View örnek tipi ReactNativeElement
  const onWord = (w: string, start: number, pageY?: number) => {
    tapY.current = pageY ?? null;
    lookupWord(pageId, page!.text, w, start);
  };
  // kart açıldıktan (ve yüklenip boyu değiştikten) sonra kartın üst kenarını ölç
  useEffect(() => {
    if (!lookup || tapY.current == null) return;
    const t = setTimeout(() => {
      sheetRef.current?.measureInWindow((_x: number, top: number) => {
        const y = tapY.current;
        if (y == null || !top) return;
        const overlap = y + 36 - (top - 12); // kelime + bir satır pay
        if (overlap > 0) scrollRef.current?.scrollTo({ y: scrollY.current + overlap, animated: !reduced });
        if (lookup.status !== 'loading') tapY.current = null;
      });
    }, 60);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lookup?.start, lookup?.status]);

  // sayfa değişince durumları sıfırla, "kaldığın yer"i kaydet
  useEffect(() => {
    setEditing(false);
    closeLookup();
    setImg(undefined);
    if (lib.pages[pageId]) rememberPage(pageId);
    if (page?.imageId) imageUri(page.imageId).then(setImg).catch(() => setImg(undefined));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageId]);

  const order = loc ? bookPageOrder(loc.book) : [];
  const idx = order.indexOf(pageId);
  const prev = order[idx - 1];
  const next = order[idx + 1];
  const go = (id?: string) => id && nav({ name: 'page', pageId: id });
  const prevIdx = useRef(idx);
  const turnDir = useRef<'next' | 'prev'>('next');

  // Web klavye kısayolları (metin düzenlerken çalışmaz)
  const keys = useRef({ prev, next, editing, lookup: !!lookup });
  keys.current = { prev, next, editing, lookup: !!lookup };
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (keys.current.editing || t?.tagName === 'INPUT' || t?.tagName === 'TEXTAREA') return;
      if (e.key === 'Escape' && keys.current.lookup) closeLookup();
      else if (e.key === 'ArrowLeft' && keys.current.prev) go(keys.current.prev);
      else if (e.key === 'ArrowRight' && keys.current.next) go(keys.current.next);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Android geri tuşu: önce açık olanı kapat (anlam kartı → düzenleme → fotoğraf → dinleme), sonra ekrandan çık
  useEffect(() => {
    if (Platform.OS === 'web' || !(lookup || editing || showImage || listenOpen)) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (lookup) closeLookup();
      else if (editing) setEditing(false);
      else if (showImage) setShowImage(false);
      else {
        listen.stop();
        setListenOpen(false);
      }
      return true;
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!lookup, editing, showImage, listenOpen]);

  // anlam kartı alttan kayarak gelir
  const sheetV = useRef(new Animated.Value(0)).current;
  const sheetOpen = !!lookup;
  useEffect(() => {
    if (reduced) return sheetV.setValue(sheetOpen ? 1 : 0);
    Animated.timing(sheetV, { toValue: sheetOpen ? 1 : 0, duration: motion.base, useNativeDriver: true }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheetOpen, reduced]);

  if (!page || !loc) {
    return (
      <Screen>
        <EmptyState
          icon="alert-circle-outline"
          title="Sayfa bulunamadı"
          text="Silinmiş ya da taşınmış olabilir."
          action={<Btn label="Derslere dön" onPress={() => nav({ name: 'library' })} />}
        />
      </Screen>
    );
  }

  const secNo = loc.book.sections.indexOf(loc.section) + 1;
  // sayfa çevirme yönü: sonraki sayfa sağdan, önceki soldan gelir
  if (prevIdx.current !== idx) {
    turnDir.current = idx >= prevIdx.current ? 'next' : 'prev';
    prevIdx.current = idx;
  }
  const turnIn = (turnDir.current === 'next' ? FadeInRight : FadeInLeft).duration(220);
  // fotoğraf notları (Türkçe dersler): fotoğraf hep görünür, İngilizce sözlük ve seslendirme yok
  const notesBook = isNotesBook(loc.book);
  // metinsiz fotoğraf sayfası: her ders türünde fotoğraf doğrudan görünür
  const photoPage = isPhotoPage(page);
  const imageVisible = (showImage || photoPage) && !!img;
  const removePage = async () => {
    if (!(await confirmAsync(photoPage ? 'Bu fotoğraf kalıcı olarak silinsin mi?' : 'Bu sayfa kalıcı olarak silinsin mi?'))) return;
    const target = next ?? prev;
    update((l) => deletePage(l, pageId));
    nav(target ? { name: 'page', pageId: target } : { name: 'book', bookId: loc.book.id });
  };
  const [coverFrom] = coverColors(loc.book.id + loc.book.title);
  const sizeIdx = READING_SIZES.indexOf(size as (typeof READING_SIZES)[number]);
  const changeSize = (d: -1 | 1) => {
    const n = READING_SIZES[Math.min(READING_SIZES.length - 1, Math.max(0, (sizeIdx < 0 ? 1 : sizeIdx) + d))];
    setSize(n);
    saveReadingSize(n);
  };

  const saveEdit = () => {
    update((l) => updatePage(l, pageId, { text: draft }));
    setEditing(false);
    toast('Sayfa kaydedildi');
  };

  // Alt çubuk: sayfa çevirme her zaman görünür; kelime kartı açıksa onun üstünde durur
  const footer = (
    <View style={[s.sheetWrap, { paddingBottom: space.md + insets.bottom }]} pointerEvents="box-none">
      <View ref={sheetRef} style={[s.sheet, { gap: space.sm }]} pointerEvents="box-none">
        {lookup && (
          <Animated.View
            style={{
              opacity: sheetV,
              transform: [{ translateY: sheetV.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }],
            }}
          >
            <WordPanel
              lookup={lookup}
              onClose={closeLookup}
              onRetry={() => lookupWord(pageId, page.text, lookup.word, lookup.start)}
              pageId={pageId}
            />
          </Animated.View>
        )}
        {listenOpen && (
          <ListenPanel
            listen={listen}
            book={loc.book}
            onClose={() => {
              listen.stop();
              setListenOpen(false);
            }}
          />
        )}
        <View style={[ps.pager, shadow(c, 3)]}>
          <Btn small icon="chevron-back" label="Önceki" disabled={!prev} onPress={() => go(prev)} />
          <View style={{ alignItems: 'center', gap: 4, flex: 1 }}>
            <Text style={s.caption} accessibilityLiveRegion="polite">
              Sayfa {idx + 1} / {order.length}
            </Text>
            <View style={ps.track}>
              <View style={[ps.fill, { width: `${((idx + 1) / order.length) * 100}%`, backgroundColor: coverFrom }]} />
            </View>
          </View>
          <Btn small iconRight="chevron-forward" label="Sonraki" disabled={!next} onPress={() => go(next)} />
        </View>
      </View>
    </View>
  );

  return (
    <Screen footer={footer} scrollRef={scrollRef} onScrollY={(y) => (scrollY.current = y)}>
      <Header
        back={{ label: loc.book.title, onPress: () => nav({ name: 'book', bookId: loc.book.id }) }}
        eyebrow={notesBook ? `${page.aiNote ? 'Ders notu' : 'Fotoğraf'} · ${idx + 1} / ${order.length}` : `${secNo}. bölüm · sayfa ${idx + 1}`}
        title={loc.section.title}
      />

      <Row style={{ justifyContent: 'space-between' }}>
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
              label={photoPage ? 'Not ekle' : 'Düzenle'}
              onPress={() => {
                closeLookup();
                setDraft(page.text);
                setEditing(true);
              }}
            />
          )}
          {!editing && !!page.text && !notesBook && (
            <Btn
              small
              variant={listenOpen ? 'primary' : 'secondary'}
              icon="headset-outline"
              label="Dinle"
              onPress={() => {
                if (listenOpen) return;
                setListenOpen(true);
                listen.play(0);
              }}
            />
          )}
          {!!page.imageId && !photoPage && (
            <Btn
              small
              icon={showImage ? 'eye-off-outline' : 'image-outline'}
              label={showImage ? 'Fotoğrafı gizle' : 'Fotoğraf'}
              onPress={() => setShowImage((x) => !x)}
            />
          )}
          {(notesBook || photoPage) && !editing && <IconBtn icon="trash-outline" tone="danger" label={photoPage ? 'Fotoğrafı sil' : 'Sayfayı sil'} onPress={removePage} />}
        </Row>
        {!editing && !!page.text && (
          <View style={ps.sizeCtl}>
            <IconBtn icon="remove" label="Yazıyı küçült" disabled={sizeIdx === 0} onPress={() => changeSize(-1)} />
            <Text style={ps.sizeLabel} accessibilityLabel={`Yazı boyutu ${size}`}>
              Aa
            </Text>
            <IconBtn icon="add" label="Yazıyı büyüt" disabled={sizeIdx === READING_SIZES.length - 1} onPress={() => changeSize(1)} />
          </View>
        )}
      </Row>

      <Reanimated.View key={pageId} entering={turnIn} style={{ gap: space.lg }}>
      {imageVisible && (
        <Card style={{ padding: space.sm, gap: space.xs }}>
          <Pressable onPress={() => setViewer(img!)} accessibilityRole="imagebutton" accessibilityLabel="Fotoğrafı tam ekran aç ve yakınlaştır">
            <Image
              source={{ uri: img }}
              style={{ width: '100%', aspectRatio: photoAspect, borderRadius: radius.md }}
              resizeMode="contain"
            />
          </Pressable>
          <Text style={[s.caption, { textAlign: 'center' }]}>Yakınlaştırmak için fotoğrafa dokun</Text>
        </Card>
      )}
      <PhotoViewer uri={viewer} onClose={() => setViewer(null)} />

      {editing ? (
        <TextInput style={s.textArea} multiline value={draft} onChangeText={setDraft} accessibilityLabel="Sayfa metni" autoFocus />
      ) : page.text && notesBook ? (
        // Türkçe ders notu: düz, seçilebilir metin; ilk satır başlık
        <Card style={[ps.paper, narrow && { paddingHorizontal: space.lg, paddingVertical: space.lg }]} elevation={2}>
          <Text selectable style={[ps.noteHead, { fontSize: size + 4, lineHeight: (size + 4) * 1.35 }]}>
            {page.text.split('\n')[0]}
          </Text>
          <Text selectable style={[ps.noteBody, { fontSize: size, lineHeight: size * 1.6 }]}>
            {page.text.split('\n').slice(1).join('\n').trim()}
          </Text>
        </Card>
      ) : page.text ? (
        <Card style={[ps.paper, narrow && { paddingHorizontal: space.lg, paddingVertical: space.lg }]} elevation={2}>
          <TappableText
            reading
            size={size}
            text={page.text}
            selectedStart={lookup?.itemId === pageId ? lookup.start : undefined}
            onWord={onWord}
          />
        </Card>
      ) : photoPage ? null : (
        <EmptyState icon="document-outline" title="Bu sayfada metin yok" text="Düzenle ile metin ekleyebilirsin." />
      )}

      </Reanimated.View>

      {!editing && !!page.text && !notesBook && (
        <Text style={[s.caption, { textAlign: 'center' }]}>
          Anlamını görmek için bir kelimeye dokun · Noktalı çizgili kelimeler sözlüğünde
          {Platform.OS === 'web' ? ' · ← → sayfa çevirir' : ''}
        </Text>
      )}
      <Text style={[s.caption, { textAlign: 'center' }]}>
        {page.aiNote ? `${page.aiNote.photos} fotoğraftan · ${page.aiNote.model.includes('opus') ? 'Claude Opus' : 'Claude Haiku'}` : page.sourceName}
        {page.engine ? ` · ${page.engine}` : ''}
        {page.confidence != null ? ` · OCR güveni %${Math.round(page.confidence)}` : ''}
      </Text>
      {/* alttaki sabit çubuk ve kart içeriği örtmesin */}
      <View style={{ height: 88 + (lookup ? 200 : 0) + (listenOpen ? 220 : 0) }} />
    </Screen>
  );
}

const useLocal = makeStyles((c) => ({
  paper: {
    // okuma sütunu ~65-75 karakter: geniş ekranda daha dar ve ortalı
    width: "100%",
    maxWidth: 680,
    alignSelf: "center",
    backgroundColor: c.paper,
    paddingVertical: space.xl + 4,
    paddingHorizontal: space.xl + 4,
    borderRadius: radius.lg,
  },
  pager: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: radius.lg,
    padding: space.sm,
    maxWidth: MAX_WIDTH,
  },
  track: { height: 4, width: '100%', maxWidth: 220, borderRadius: radius.pill, backgroundColor: c.cardAlt, overflow: 'hidden' },
  fill: { height: 4, borderRadius: radius.pill },
  sizeCtl: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: radius.md,
  },
  noteHead: { fontFamily: ff.readSemi, color: c.text, marginBottom: space.md },
  noteBody: { fontFamily: ff.read, color: c.text },
  sizeLabel: { fontSize: font.body, fontFamily: ff.readSemi, color: c.text, paddingHorizontal: 2 },
}));
