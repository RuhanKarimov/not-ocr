// Çoklu seçim: basılı tutunca seçim modu açılır; dokunmak seçer/bırakır.
// Seçim modundayken basılı tutmak sayfanın içeriğini önizler (bırakınca kapanır).
// Alttaki çubuk: sil, başka ders/bölüme taşı, (tek seçiliyse) sırasını değiştir.
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { BackHandler, Image, Platform, ScrollView, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInDown, SlideOutDown, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { imageUri } from '../library/db';
import { useLibrary } from '../library/LibraryContext';
import { addSection, dayKey, dayTitle, deletePages, ensureDaySection, isNotesBook, movePage, movePagesTo } from '../library/model';
import { confirmAsync } from '../utils/confirm';
import { ff, font, makeStyles, radius, shadow, space, useTheme } from '../theme';
import { Btn, Chip, IconBtn, Row, useStyles } from './ui';
import { useToast } from './Toast';

export function useSelection() {
  const [ids, setIds] = useState<string[]>([]);
  const [peek, setPeek] = useState<string | null>(null);
  const active = ids.length > 0;
  // Android geri tuşu: önce seçimi bitir
  useEffect(() => {
    if (!active || Platform.OS === 'web') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setIds([]);
      return true;
    });
    return () => sub.remove();
  }, [active]);
  const toggle = (id: string) => setIds((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]));
  /**
   * Bir öğeye verilecek dokunma davranışı:
   * normalde dokun = aç, basılı tut = seçim modunu başlat;
   * seçim modunda dokun = seç/bırak, basılı tut = önizle (bırakınca kapanır).
   */
  const pressProps = (id: string, open: () => void) => ({
    onPress: () => (active ? toggle(id) : open()),
    onLongPress: () => (active ? setPeek(id) : setIds([id])),
    onPressOut: () => setPeek(null),
    delayLongPress: 350,
  });
  return { ids, active, isSelected: (id: string) => ids.includes(id), toggle, clear: () => setIds([]), setIds, peek, pressProps };
}
export type Selection = ReturnType<typeof useSelection>;

/** Seçilen sayfanın büyük önizlemesi (dokunmayı engellemez; parmak kalkınca kapanır) */
export function PeekPreview({ pageId }: { pageId: string | null }) {
  const ss = useLocal();
  const { lib } = useLibrary();
  const page = pageId ? lib.pages[pageId] : undefined;
  const [uri, setUri] = useState<string>();
  useEffect(() => {
    setUri(undefined);
    if (page?.imageId) imageUri(page.imageId).then(setUri).catch(() => undefined);
  }, [page?.imageId]);
  if (!page) return null;
  return (
    <Animated.View entering={FadeIn.duration(120)} exiting={FadeOut.duration(100)} style={ss.peekWrap} pointerEvents="none">
      <Animated.View entering={ZoomIn.duration(160)} style={ss.peekCard}>
        {uri ? (
          <Image source={{ uri }} style={ss.peekImg} resizeMode="contain" />
        ) : (
          <Text style={ss.peekText} numberOfLines={24}>
            {page.text.trim() || '(boş sayfa)'}
          </Text>
        )}
        {!!uri && !!page.text.trim() && (
          <Text style={ss.peekCaption} numberOfLines={3}>
            {page.text.trim()}
          </Text>
        )}
      </Animated.View>
    </Animated.View>
  );
}

/**
 * Seçim çubuğu. axis: sıralama oklarının yönü (ızgarada sağ/sol, listede yukarı/aşağı).
 * Tek bir sayfa seçiliyse sırasını değiştirmek için oklar çıkar.
 */
export function SelectionBar({ sel, axis = 'list' }: { sel: Selection; axis?: 'grid' | 'list' }) {
  const s = useStyles();
  const ss = useLocal();
  const { c } = useTheme();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { lib, update } = useLibrary();
  const [moving, setMoving] = useState(false);
  const n = sel.ids.length;
  useEffect(() => {
    if (!n) setMoving(false);
  }, [n]);
  if (!n) return null;

  const remove = async () => {
    const photos = sel.ids.filter((id) => lib.pages[id]?.imageId).length;
    const what = photos === n ? `${n} fotoğraf` : `${n} sayfa`;
    if (!(await confirmAsync(`${what} kalıcı olarak silinsin mi?`))) return;
    update((l) => deletePages(l, sel.ids));
    toast(`${what} silindi`, 'info');
    sel.clear();
  };

  /** sectionId boşsa: fotoğraf notu dersinde bugünün ders günü, diğerlerinde "Genel" bölümü açılır */
  const moveTo = (bookId: string, sectionId: string, title: string) => {
    update((l) => {
      let target = sectionId;
      let lib1 = l;
      if (!target) {
        const notes = isNotesBook(l.books.find((b) => b.id === bookId));
        [lib1, target] = notes ? ensureDaySection(l, bookId) : addSection(l, bookId, 'Genel');
      }
      return movePagesTo(lib1, sel.ids, bookId, target);
    });
    toast(`${n} sayfa "${title}" bölümüne taşındı`);
    sel.clear();
  };

  const one = n === 1 ? sel.ids[0] : null;

  return (
    <Animated.View
      entering={SlideInDown.duration(220)}
      exiting={SlideOutDown.duration(160)}
      style={[s.sheetWrap, { paddingBottom: space.md + insets.bottom }]}
      pointerEvents="box-none"
    >
      <View style={[s.sheet, ss.bar, shadow(c, 3)]}>
        <Row wrap={false}>
          <IconBtn icon="close" label="Seçimi bitir" onPress={sel.clear} />
          <Text style={[ss.count, { flex: 1 }]}>{n} seçili</Text>
          {one && (
            <>
              <IconBtn
                icon={axis === 'grid' ? 'arrow-back' : 'arrow-up'}
                label="Sırada öne al"
                onPress={() => update((l) => movePage(l, one, -1))}
              />
              <IconBtn
                icon={axis === 'grid' ? 'arrow-forward' : 'arrow-down'}
                label="Sırada geri al"
                onPress={() => update((l) => movePage(l, one, 1))}
              />
            </>
          )}
          <IconBtn icon="swap-horizontal" label="Başka yere taşı" active={moving} onPress={() => setMoving((x) => !x)} />
          <IconBtn icon="trash-outline" tone="danger" label="Seçilenleri sil" onPress={remove} />
        </Row>
        {!moving && <Text style={s.caption}>Dokun: seç · Basılı tut: içeriğe bak</Text>}
        {moving && (
          <ScrollView style={{ maxHeight: 260 }} contentContainerStyle={{ gap: space.sm }}>
            <Text style={s.caption}>Nereye taşınsın? (bölümün sonuna eklenir)</Text>
            {lib.books.map((b) => (
              <View key={b.id} style={{ gap: space.xs }}>
                <Row>
                  <Ionicons name={isNotesBook(b) ? 'camera-outline' : 'book-outline'} size={16} color={c.textMuted} />
                  <Text style={s.label}>{b.title}</Text>
                </Row>
                <Row>
                  {b.sections
                    .filter((x) => !x.notesOf)
                    .map((x) => (
                      <Chip key={x.id} small label={x.title} active={false} onPress={() => moveTo(b.id, x.id, x.title)} />
                    ))}
                  {isNotesBook(b) && !b.sections.some((x) => x.day === dayKey() && !x.notesOf) && (
                    <Chip small icon="today-outline" label={`Bugün (${dayTitle(dayKey())})`} active={false} onPress={() => moveTo(b.id, '', 'Bugün')} />
                  )}
                  {!isNotesBook(b) && !b.sections.length && (
                    <Chip small icon="add" label="Genel (yeni bölüm)" active={false} onPress={() => moveTo(b.id, '', 'Genel')} />
                  )}
                </Row>
              </View>
            ))}
          </ScrollView>
        )}
      </View>
    </Animated.View>
  );
}

/** Seçim işareti (küçük resmin/satırın köşesinde) */
export function SelectMark({ on, onImage }: { on: boolean; onImage?: boolean }) {
  const ss = useLocal();
  const { c } = useTheme();
  return (
    <View
      style={[
        ss.mark,
        // fotoğraf üstünde beyaz halka, listede tema rengi halka
        !onImage && { borderColor: c.textMuted, backgroundColor: 'transparent' },
        on && { backgroundColor: c.primary, borderColor: c.primary },
      ]}
    >
      {on && <Ionicons name="checkmark" size={16} color={c.onPrimary} />}
    </View>
  );
}

const useLocal = makeStyles((c) => ({
  bar: {
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: radius.lg,
    padding: space.sm,
    paddingHorizontal: space.md,
    gap: space.xs,
  },
  count: { fontSize: font.body, fontFamily: ff.bold, color: c.text },
  peekWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.lg,
  },
  peekCard: {
    width: '100%',
    maxWidth: 640,
    maxHeight: '85%',
    backgroundColor: c.card,
    borderRadius: radius.lg,
    padding: space.sm,
    gap: space.sm,
  },
  peekImg: { width: '100%', aspectRatio: 3 / 4, borderRadius: radius.md },
  peekText: { fontSize: font.body, fontFamily: ff.read, color: c.text, lineHeight: 24, padding: space.md },
  peekCaption: { fontSize: font.small, fontFamily: ff.regular, color: c.textMuted, paddingHorizontal: space.sm },
  mark: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.95)',
    backgroundColor: 'rgba(0,0,0,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
