// Ana ekran: karşılama + istatistikler, "kaldığın yerden devam et", ders kapakları (ızgara).
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { useToast } from '../components/Toast';
import { CaptureCard } from '../components/CaptureCard';
import { MenuItems } from '../components/Menu';
import { Badge, Btn, Card, EmptyState, Field, IconBtn, PressableScale, Row, Screen, SectionTitle, Segmented, useStyles } from '../components/ui';
import { useLibrary } from '../library/LibraryContext';
import { addBook, bookPageCount, bookPageOrder, deleteBook, isNotesBook, locatePage, moveBook, pageTitle, renameBook, setBookKind, type Book, type BookKind } from '../library/model';
import { setCaptureTarget, useCaptureTarget } from '../notes/captureTarget';
import { confirmKindChange } from '../notes/kind';
import type { Navigate } from '../navigation';
import { coverColors, ff, font, icon, makeStyles, radius, shadow, space, useTheme } from '../theme';
import { confirmAsync } from '../utils/confirm';
import { loadReading } from '../utils/lastRead';
import { useVocab } from '../vocab/VocabContext';

const initials = (t: string) =>
  t
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toLocaleUpperCase('tr'))
    .join('');

export default function LibraryScreen({ nav }: { nav: Navigate }) {
  const s = useStyles();
  const ls = useLocal();
  const { c } = useTheme();
  const toast = useToast();
  const { width } = useWindowDimensions();
  const twoCols = width >= 720;
  const { lib, ready, saveError, update } = useLibrary();
  const { vocab } = useVocab();
  const [newTitle, setNewTitle] = useState('');
  const [adding, setAdding] = useState(false);
  const [newKind, setNewKind] = useState<BookKind>('language');
  const captureTarget = useCaptureTarget();
  const [editing, setEditing] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [menu, setMenu] = useState<string | null>(null);

  const entries = Object.values(vocab.entries);
  const learning = entries.filter((e) => e.status === 'learning').length;
  const known = entries.length - learning;
  const totalPages = Object.keys(lib.pages).length;

  // ders başına sözlüğe eklenen kelime sayısı (bağlam cümlesi o dersin sayfasından)
  const wordsByBook = useMemo(() => {
    const m = new Map<string, number>();
    for (const b of lib.books) {
      const pages = new Set(bookPageOrder(b));
      const n = entries.filter((e) => e.senses.some((x) => x.contexts.some((cx) => cx.pageId && pages.has(cx.pageId)))).length;
      m.set(b.id, n);
    }
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lib, vocab]);

  // kaldığın yer
  const last = loadReading().lastPageId;
  const lastLoc = last ? locatePage(lib, last) : undefined;
  const lastPage = last ? lib.pages[last] : undefined;

  const create = () => {
    if (!newTitle.trim()) return;
    let id = '';
    update((l) => {
      const [next, newId] = addBook(l, newTitle, newKind);
      id = newId;
      return next;
    });
    // ilk fotoğraf notu dersi kendiliğinden hedef olur
    if (newKind === 'notes' && !lib.books.some((b) => b.id === captureTarget && isNotesBook(b))) setCaptureTarget(id);
    toast(`"${newTitle.trim()}" dersi eklendi`);
    setNewTitle('');
    setAdding(false);
  };
  const saveRename = (id: string) => {
    update((l) => renameBook(l, id, editTitle));
    setEditing(null);
  };

  const today = new Date().toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' });

  // Telefonda dört kutu tek satırda ve küçük: dersler ilk ekranda görünsün (içerik önceliği)
  const Stat = ({ value, label, ic }: { value: number; label: string; ic: React.ComponentProps<typeof Ionicons>['name'] }) => (
    <View
      style={[ls.stat, twoCols ? { flexBasis: '23%' } : ls.statCompact]}
      accessible
      accessibilityLabel={`${label}: ${value}`}
    >
      {twoCols && <Ionicons name={ic} size={icon.md} color="rgba(255,255,255,0.85)" />}
      <Text style={[ls.statValue, !twoCols && { fontSize: font.h2 }]}>{value}</Text>
      <Text style={[ls.statLabel, !twoCols && { fontSize: font.small }]}>{label}</Text>
    </View>
  );

  // Telefon: ders = kompakt satır (küçük kapak + ad + sayılar); birden çok ders ilk ekranda görünsün
  const renderBookRow = (b: Book, i: number, count: number, words: number, from: string, to: string) => (
    <View key={b.id} style={ls.cell}>
      <Card style={ls.rowCard}>
        <View style={ls.rowWrap}>
        <Pressable
          onPress={() => nav({ name: 'book', bookId: b.id })}
          accessibilityRole="button"
          accessibilityLabel={`${b.title} dersini aç, ${b.sections.length} bölüm, ${count} sayfa`}
          style={({ pressed }) => [ls.rowMain, pressed && { backgroundColor: c.cardAlt }]}
        >
          <LinearGradient colors={[from, to]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={ls.thumb}>
            {isNotesBook(b) ? (
              <Ionicons name="camera-outline" size={24} color={c.onHero} />
            ) : (
              <Text style={ls.thumbText}>{initials(b.title) || '?'}</Text>
            )}
          </LinearGradient>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={s.h3} numberOfLines={1}>
              {b.title}
            </Text>
            <Text style={s.caption} numberOfLines={1}>
              {isNotesBook(b)
                ? `Fotoğraf notları · ${b.sections.filter((x) => !x.notesOf).length} ders günü · ${count} sayfa`
                : `${b.sections.length} bölüm · ${count} sayfa${words > 0 ? ` · ${words} kelime` : ''}`}
            </Text>
          </View>
        </Pressable>
          {/* menü düğmesi satır düğmesinin dışında (iç içe düğme olmasın) */}
          <IconBtn icon="ellipsis-vertical" label="Ders işlemleri" active={menu === b.id} onPress={() => setMenu(menu === b.id ? null : b.id)} />
        </View>
        {editing === b.id && (
          <Row wrap={false} style={{ paddingHorizontal: space.md, paddingBottom: space.md }}>
            <Field style={{ flex: 1 }} value={editTitle} onChangeText={setEditTitle} autoFocus onSubmitEditing={() => saveRename(b.id)} accessibilityLabel="Ders adı" />
            <Btn small variant="primary" label="Kaydet" onPress={() => saveRename(b.id)} />
          </Row>
        )}
        {menu === b.id && bookMenu(b, i, count)}
      </Card>
    </View>
  );

  const bookMenu = (b: Book, i: number, count: number) => (
    <View style={ls.menuWrap}>
      <MenuItems
        onDone={() => setMenu(null)}
        items={[
          {
            icon: 'create-outline',
            label: 'Adını değiştir',
            onPress: () => {
              setEditing(b.id);
              setEditTitle(b.title);
            },
          },
          { icon: 'arrow-up', label: 'Yukarı taşı', hidden: i === 0, onPress: () => update((l) => moveBook(l, b.id, -1)) },
          { icon: 'arrow-down', label: 'Aşağı taşı', hidden: i === lib.books.length - 1, onPress: () => update((l) => moveBook(l, b.id, 1)) },
          {
            icon: isNotesBook(b) ? 'document-text-outline' : 'camera-outline',
            label: isNotesBook(b) ? 'İngilizce metin dersine dönüştür' : 'Fotoğraf notları dersine dönüştür',
            onPress: async () => {
              const toNotes = !isNotesBook(b);
              if (!(await confirmKindChange(b.title, toNotes ? 'notes' : 'language'))) return;
              update((l) => setBookKind(l, b.id, toNotes ? 'notes' : 'language'));
              if (toNotes && !lib.books.some((x) => x.id === captureTarget && isNotesBook(x))) setCaptureTarget(b.id);
              toast(toNotes ? `"${b.title}" artık fotoğraf notları dersi` : `"${b.title}" artık İngilizce metin dersi`);
            },
          },
          {
            icon: 'trash-outline',
            label: 'Dersi sil',
            danger: true,
            onPress: async () => {
              if (await confirmAsync(`"${b.title}" dersi ve içindeki ${count} sayfa kalıcı olarak silinsin mi?`)) {
                update((l) => deleteBook(l, b.id));
                toast('Ders silindi', 'info');
              }
            },
          },
        ]}
      />
    </View>
  );

  const renderBook = (b: Book, i: number) => {
    const count = bookPageCount(b);
    const words = wordsByBook.get(b.id) ?? 0;
    const [from, to] = coverColors(b.id + b.title);
    if (!twoCols) return renderBookRow(b, i, count, words, from, to);
    return (
      <View key={b.id} style={[ls.cell, twoCols && { flexBasis: '48.5%' }]}>
        <Card style={ls.bookCard} elevation={2}>
          <PressableScale
            onPress={() => nav({ name: 'book', bookId: b.id })}
            accessibilityRole="button"
            accessibilityLabel={`${b.title} dersini aç, ${b.sections.length} bölüm, ${count} sayfa`}
            scaleTo={0.985}
          >
            <LinearGradient colors={[from, to]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={ls.cover}>
              <Text style={ls.coverInitials}>{initials(b.title) || '?'}</Text>
              <Ionicons name="book" size={72} color="rgba(255,255,255,0.14)" style={ls.coverIcon} />
            </LinearGradient>
            <View style={ls.bookBody}>
              {editing === b.id ? null : (
                <Text style={s.h3} numberOfLines={2}>
                  {b.title}
                </Text>
              )}
              <Row>
                <Badge icon="layers-outline" label={`${b.sections.length} bölüm`} />
                <Badge icon="document-text-outline" label={`${count} sayfa`} tone={count ? 'primary' : 'muted'} />
                {words > 0 && <Badge icon="bookmark-outline" label={`${words} kelime`} tone="success" />}
              </Row>
            </View>
          </PressableScale>

          {editing === b.id && (
            <View style={[ls.bookBody, { paddingTop: 0 }]}>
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
              </Row>
            </View>
          )}

          <View style={ls.bookFoot}>
            <Btn small variant="ghost" iconRight="arrow-forward" label="Aç" onPress={() => nav({ name: 'book', bookId: b.id })} />
            <View style={{ flex: 1 }} />
            <IconBtn icon="ellipsis-vertical" label="Ders işlemleri" active={menu === b.id} onPress={() => setMenu(menu === b.id ? null : b.id)} />
          </View>
          {menu === b.id && bookMenu(b, i, count)}
        </Card>
      </View>
    );
  };

  return (
    <Screen wide>
      {/* Karşılama: telefonda sade başlık (içerik önde), genişte renkli blok */}
      {!twoCols ? (
        <View style={{ gap: space.md }}>
          <View style={{ gap: 2 }}>
            <Text style={s.eyebrow}>{today}</Text>
            <Text style={s.h1} accessibilityRole="header">
              İyi çalışmalar!
            </Text>
          </View>
          <View style={ls.flatStats}>
            {[
              [lib.books.length, 'Ders'],
              [totalPages, 'Sayfa'],
              [learning, 'Öğreniyor'],
              [known, 'Öğrendim'],
            ].map(([v, l]) => (
              <View key={l} style={ls.flatStat} accessible accessibilityLabel={`${l}: ${v}`}>
                <Text style={ls.flatValue}>{v}</Text>
                <Text style={s.caption} numberOfLines={1}>
                  {l}
                </Text>
              </View>
            ))}
          </View>
          {totalPages === 0 && (
            <Row>
              <Btn variant="primary" icon="add-circle-outline" label="İlk notunu ekle" onPress={() => nav({ name: 'import' })} />
            </Row>
          )}
        </View>
      ) : (
      <LinearGradient
        colors={[c.heroFrom, c.heroTo]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[ls.hero, !twoCols && { padding: space.lg, gap: space.sm }, shadow(c, 2)]}
      >
        <View style={ls.heroGlow} />
        <Text style={ls.heroEyebrow}>{today}</Text>
        <Text style={[ls.heroTitle, !twoCols && { fontSize: font.h1 }]}>İyi çalışmalar!</Text>
        <Text style={ls.heroText}>
          {lib.books.length
            ? `${lib.books.length} derste ${totalPages} sayfa notun var.`
            : 'Ders notlarını ekle, okurken bilmediğin kelimeleri sözlüğüne kaydet.'}
        </Text>
        <View style={ls.stats}>
          <Stat value={lib.books.length} label="Ders" ic="library-outline" />
          <Stat value={totalPages} label="Sayfa" ic="document-text-outline" />
          <Stat value={learning} label="Öğreniyorum" ic="school-outline" />
          <Stat value={known} label="Öğrendim" ic="checkmark-done-outline" />
        </View>
        {/* Üst/alt çubukta aynı butonlar var; burada sadece hiç not yokken ilk adımı göster */}
        {totalPages === 0 && (
          <Row>
            <Btn variant="onHero" icon="add-circle-outline" label="İlk notunu ekle" onPress={() => nav({ name: 'import' })} />
          </Row>
        )}
      </LinearGradient>
      )}

      {!!saveError && <Text style={s.error}>{saveError}</Text>}

      {/* Derste kayıt: hedef derse tek dokunuşla fotoğraf */}
      <CaptureCard
        nav={nav}
        onNewCourse={() => {
          setNewKind('notes');
          setAdding(true);
        }}
      />

      {/* Kaldığın yerden devam et */}
      {lastLoc && lastPage && (
        <PressableScale
          onPress={() => nav({ name: 'page', pageId: last! })}
          accessibilityRole="button"
          accessibilityLabel={`Kaldığın yerden devam et: ${lastLoc.book.title}, ${lastLoc.section.title}`}
          scaleTo={0.985}
        >
          <Card elevation={2} style={ls.continueCard}>
            <View style={[ls.continueStripe, { backgroundColor: coverColors(lastLoc.book.id + lastLoc.book.title)[0] }]} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={s.eyebrow}>Kaldığın yerden devam et</Text>
              <Text style={s.h3} numberOfLines={1}>
                {lastLoc.book.title} · {lastLoc.section.title}
              </Text>
              <Text style={s.muted} numberOfLines={1}>
                {pageTitle(lastPage)}
              </Text>
              {(() => {
                const order = bookPageOrder(lastLoc.book);
                const pos = order.indexOf(last!) + 1;
                return (
                  <View style={{ gap: 4, marginTop: 4 }}>
                    <View style={ls.track}>
                      <View style={[ls.fill, { width: `${Math.round((pos / order.length) * 100)}%` }]} />
                    </View>
                    <Text style={s.caption}>
                      Sayfa {pos} / {order.length}
                    </Text>
                  </View>
                );
              })()}
            </View>
            <View style={ls.continueBtn}>
              <Ionicons name="play" size={20} color={c.onPrimary} />
            </View>
          </Card>
        </PressableScale>
      )}

      {/* Dersler */}
      <SectionTitle
        title="Derslerim"
        right={!adding && lib.books.length > 0 ? <Btn small variant="ghost" icon="add" label="Yeni ders" onPress={() => setAdding(true)} /> : undefined}
      />

      {!ready ? (
        <ActivityIndicator color={c.primary} />
      ) : lib.books.length === 0 && !adding ? (
        <Card>
          <EmptyState
            icon="library-outline"
            title="İlk dersini oluştur"
            text="Her ders bir kitap gibi: içine konu bölümleri ve sayfalar eklersin."
            action={<Btn variant="primary" icon="add" label="Yeni ders" onPress={() => setAdding(true)} />}
          />
        </Card>
      ) : (
        <View style={[ls.grid, !twoCols && { gap: space.md }]}>
          {lib.books.map(renderBook)}
          {adding && (
            <View style={[ls.cell, twoCols && { flexBasis: '48.5%' }]}>
              <Card tone="primary" style={{ gap: space.md }}>
                <Text style={s.label}>Yeni ders</Text>
                <Segmented<BookKind>
                  value={newKind}
                  onChange={setNewKind}
                  options={[
                    { value: 'language', label: 'İngilizce metin' },
                    { value: 'notes', label: 'Fotoğraf notları' },
                  ]}
                />
                <Text style={s.caption}>
                  {newKind === 'notes'
                    ? 'Hocanın tahtası ve notları fotoğraf olarak saklanır; her ders günü ayrı bölüm olur. Sonra yapay zekâyla düzenli ders notu çıkarabilirsin.'
                    : 'Fotoğraf ya da PDF metne çevrilir; kelimeye dokununca anlamı çıkar, diyaloglar seslendirilir.'}
                </Text>
                <Field
                  value={newTitle}
                  onChangeText={setNewTitle}
                  placeholder={newKind === 'notes' ? 'ör. Gaz Türbinleri' : 'ör. İngilizce B1'}
                  autoFocus
                  onSubmitEditing={create}
                  accessibilityLabel="Yeni ders adı"
                />
                <Row>
                  <Btn variant="primary" icon="add" label="Oluştur" onPress={create} disabled={!newTitle.trim()} />
                  <Btn variant="ghost" label="Vazgeç" onPress={() => setAdding(false)} />
                </Row>
              </Card>
            </View>
          )}
        </View>
      )}
    </Screen>
  );
}

const useLocal = makeStyles((c) => ({
  hero: { borderRadius: radius.lg + 4, padding: space.xl, gap: space.md, overflow: 'hidden' },
  heroGlow: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(255,255,255,0.10)',
    top: -90,
    right: -70,
  },
  heroEyebrow: { color: 'rgba(255,255,255,0.8)', fontSize: font.caption, fontFamily: ff.bold, letterSpacing: 1, textTransform: 'uppercase' },
  heroTitle: { color: c.onHero, fontSize: font.display, fontFamily: ff.xbold, letterSpacing: -0.8 },
  heroText: { color: 'rgba(255,255,255,0.9)', fontSize: font.body, fontFamily: ff.medium, lineHeight: 22, maxWidth: 520 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginVertical: space.xs },
  stat: {
    flexGrow: 1,
    backgroundColor: 'rgba(255,255,255,0.13)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    borderRadius: radius.md,
    padding: space.md,
    gap: 2,
  },
  // telefonda 2×2, sayı + etiket yan yana: etiketler kesilmeden sığar
  statCompact: {
    flexBasis: '47%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.sm,
    paddingHorizontal: space.md,
  },
  statValue: { color: c.onHero, fontSize: font.h1, fontFamily: ff.xbold, letterSpacing: -0.5 },
  statLabel: { color: 'rgba(255,255,255,0.85)', fontSize: font.caption, fontFamily: ff.semibold },
  continueCard: { flexDirection: 'row', alignItems: 'center', gap: space.lg, overflow: 'hidden', paddingLeft: space.xl },
  continueStripe: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 6 },
  continueBtn: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    backgroundColor: c.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow(c, 2),
  },
  track: { height: 6, borderRadius: radius.pill, backgroundColor: c.cardAlt, overflow: 'hidden' },
  fill: { height: 6, borderRadius: radius.pill, backgroundColor: c.primary },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg, justifyContent: 'space-between' },
  cell: { flexBasis: '100%', flexGrow: 0 },
  bookCard: { padding: 0, gap: 0, overflow: 'hidden' },
  rowCard: { padding: 0, gap: 0, overflow: 'hidden' },
  rowWrap: { flexDirection: 'row', alignItems: 'center', paddingRight: space.xs },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  thumb: { width: 52, height: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  thumbText: { color: c.onHero, fontSize: font.h3, fontFamily: ff.xbold },
  menuWrap: { paddingHorizontal: space.sm, paddingBottom: space.sm },
  flatStats: { flexDirection: 'row', backgroundColor: c.card, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, paddingVertical: space.md },
  flatStat: { flex: 1, alignItems: 'center', gap: 2 },
  flatValue: { fontSize: font.h2, fontFamily: ff.xbold, color: c.text },
  cover: { height: 112, padding: space.lg, justifyContent: 'flex-end', overflow: 'hidden' },
  coverInitials: { color: '#fff', fontSize: 34, fontFamily: ff.xbold, letterSpacing: -1 },
  coverIcon: { position: 'absolute', right: -6, top: -4, transform: [{ rotate: '-12deg' }] },
  bookBody: { padding: space.lg, paddingBottom: space.sm, gap: space.sm },
  bookFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.sm,
    paddingBottom: space.sm,
    flexWrap: 'wrap',
  },
  addRow: { minHeight: 60, flexDirection: 'row', padding: space.md },
  addCell: {
    minHeight: 120,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: c.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    padding: space.lg,
  },
}));
