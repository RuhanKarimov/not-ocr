// Fotoğraf notları dersi (ör. Gaz Türbinleri): ders günleri en yeniden eskiye, her günün fotoğrafları ızgarada.
// Her gün için "Ders notu çıkar": ücretsiz (PDF → Claude uygulaması) ya da uygulama içinde (kendi Claude anahtarınla).
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, Text, View } from 'react-native';
import { NOTES_MODELS, MAX_NOTE_PHOTOS, freePrompt, type LectureNotes, type NotesQuality } from '../../shared/notes';
import { apiPost, getCapabilities } from '../api/client';
import { loadSettings } from '../settings';
import Reanimated, { FadeIn } from 'react-native-reanimated';
import { EmptyPagesNotice } from '../components/EmptyPagesNotice';
import { MenuItems } from '../components/Menu';
import { PeekPreview, SelectMark, SelectionBar, useSelection, type Selection } from '../components/Selection';
import { useToast } from '../components/Toast';
import { Btn, Card, EmptyState, Field, Header, IconBtn, Row, Screen, Segmented, useStyles } from '../components/ui';
import { imageUri } from '../library/db';
import { useLibrary } from '../library/LibraryContext';
import {
  bookPageCount,
  deleteSection,
  isPhotoPage,
  putLectureNotes,
  renameBook,
  renameSection,
  setBookKind,
  type Page,
  type Section,
} from '../library/model';
import type { Navigate } from '../navigation';
import { setCaptureTarget, useCaptureTarget } from '../notes/captureTarget';
import { confirmKindChange } from '../notes/kind';
import { photosBase64 } from '../notes/photos';
import { discardPickerFile } from '../ocr/queueStore';
import { sharePhotosPdf } from '../notes/share';
import { useQuickCapture } from '../notes/useQuickCapture';
import { coverColors, ff, font, makeStyles, radius, shadow, space, useTheme } from '../theme';
import { confirmAsync } from '../utils/confirm';

type GenState = { status: 'idle' | 'working' | 'error'; error?: string; step?: string };

export default function NotesBookScreen({ bookId, nav }: { bookId: string; nav: Navigate }) {
  const s = useStyles();
  const ns = useLocal();
  const { c } = useTheme();
  const toast = useToast();
  const { lib, update, savePages } = useLibrary();
  const book = lib.books.find((b) => b.id === bookId);
  const targetId = useCaptureTarget();
  const { camera, gallery, busy } = useQuickCapture();
  const [editing, setEditing] = useState<string | null>(null); // 'book' ya da bölüm id
  const [editTitle, setEditTitle] = useState('');
  const [panelFor, setPanelFor] = useState<string | null>(null);
  const [quality, setQuality] = useState<NotesQuality>('best');
  const [gen, setGen] = useState<Record<string, GenState>>({});
  const [hasKey, setHasKey] = useState(false);
  const sel = useSelection();
  const [openMenu, setOpenMenu] = useState<string | null>(null); // 'book' ya da ders günü id
  const toggleMenu = (id: string) => setOpenMenu((m) => (m === id ? null : id));

  // kendi Claude anahtarın ya da sunucuda anahtar varsa uygulama içinde oluşturulabilir
  useEffect(() => {
    getCapabilities(loadSettings().apiUrl).then((c) => setHasKey(c.define));
  }, []);

  if (!book) {
    return (
      <Screen>
        <EmptyState icon="alert-circle-outline" title="Ders bulunamadı" action={<Btn label="Derslere dön" onPress={() => nav({ name: 'library' })} />} />
      </Screen>
    );
  }

  const [from, to] = coverColors(book.id + book.title);
  const isTarget = targetId === book.id;
  const days = book.sections.filter((x) => !x.notesOf).reverse(); // en yeni ders üstte
  const notesFor = (secId: string) => book.sections.find((x) => x.notesOf === secId);
  const photoPages = (sec: Section) => sec.pageIds.map((id) => lib.pages[id]).filter(isPhotoPage) as Page[];

  const saveTitle = () => {
    if (editing === 'book') update((l) => renameBook(l, book.id, editTitle));
    else if (editing) update((l) => renameSection(l, book.id, editing, editTitle));
    setEditing(null);
  };
  const titleEditor = (label: string) => (
    <Row wrap={false}>
      <Field style={{ flex: 1 }} value={editTitle} onChangeText={setEditTitle} autoFocus onSubmitEditing={saveTitle} accessibilityLabel={label} />
      <Btn small variant="primary" label="Kaydet" onPress={saveTitle} />
      <IconBtn icon="close" label="Vazgeç" onPress={() => setEditing(null)} />
    </Row>
  );

  /** Galeriden belirli bir ders gününe fotoğraf ekle (sonradan hatırlananlar için) */
  const addToDay = async (sec: Section) => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, quality: 0.9 });
    if (res.canceled || !res.assets.length) return;
    await savePages(
      book.id,
      sec.id,
      res.assets.map((a) => ({ uri: a.uri, text: '', rawText: '', sourceName: 'Fotoğraf (galeriden)' }))
    );
    res.assets.forEach((a) => discardPickerFile(a.uri));
    toast(`${res.assets.length} fotoğraf eklendi`);
  };

  const shareFree = async (sec: Section) => {
    const pages = photoPages(sec);
    try {
      setGen((g) => ({ ...g, [sec.id]: { status: 'working', step: 'PDF hazırlanıyor…' } }));
      const imgs = await photosBase64(pages);
      await sharePhotosPdf(`${book.title} - ${sec.title}`, imgs, freePrompt(book.title, sec.title));
      setGen((g) => ({ ...g, [sec.id]: { status: 'idle' } }));
      toast('İstem panoya kopyalandı: Claude’da mesaj kutusuna yapıştır', 'info');
    } catch (e: any) {
      setGen((g) => ({ ...g, [sec.id]: { status: 'error', error: String(e?.message ?? e) } }));
    }
  };

  const generate = async (sec: Section) => {
    const pages = photoPages(sec);
    try {
      setGen((g) => ({ ...g, [sec.id]: { status: 'working', step: 'Fotoğraflar hazırlanıyor…' } }));
      const imgs = await photosBase64(pages.slice(0, MAX_NOTE_PHOTOS));
      setGen((g) => ({ ...g, [sec.id]: { status: 'working', step: 'Claude notları yazıyor… (1-2 dakika sürebilir)' } }));
      const notes = await apiPost<LectureNotes>(loadSettings().apiUrl, '/api/notes', {
        images: imgs,
        course: book.title,
        day: sec.title,
        quality,
      });
      update((l) => {
        const [next] = putLectureNotes(l, book.id, sec.id, `Ders notu · ${notes.title}`, notes.sections, {
          model: NOTES_MODELS[quality].id,
          photos: imgs.length,
        });
        return next;
      });
      setGen((g) => ({ ...g, [sec.id]: { status: 'idle' } }));
      setPanelFor(null);
      toast('Ders notu hazır');
    } catch (e: any) {
      setGen((g) => ({ ...g, [sec.id]: { status: 'error', error: String(e?.message ?? e) } }));
    }
  };

  const total = bookPageCount(book);

  return (
    <Screen
      footer={
        <>
          <SelectionBar sel={sel} axis="grid" />
          <PeekPreview pageId={sel.peek} />
        </>
      }
    >
      <Header back={{ label: 'Dersler', onPress: () => nav({ name: 'library' }) }} title="" />

      {/* Kapak: ders adı, hedef ders ve hızlı çekim */}
      <LinearGradient colors={[from, to]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[ns.cover, shadow(c, 2)]}>
        <Ionicons name="camera" size={110} color="rgba(255,255,255,0.12)" style={ns.coverIcon} />
        {editing === 'book' ? (
          <View style={{ backgroundColor: c.card, borderRadius: radius.md, padding: space.sm }}>{titleEditor('Ders adı')}</View>
        ) : (
          <Row wrap={false} style={{ alignItems: 'flex-start' }}>
            <Text style={[ns.coverTitle, { flex: 1 }]} accessibilityRole="header">
              {book.title}
            </Text>
            <IconBtn icon="ellipsis-vertical" tone="onHero" label="Ders işlemleri" active={openMenu === 'book'} onPress={() => toggleMenu('book')} />
          </Row>
        )}
        <Text style={ns.coverMeta}>
          {isTarget ? 'Hedef ders · ' : ''}Fotoğraf notları · {days.length} ders günü · {total} sayfa
        </Text>
        {openMenu === 'book' ? (
          <MenuItems
            onHero
            onDone={() => setOpenMenu(null)}
            items={[
              {
                icon: 'create-outline',
                label: 'Adını değiştir',
                onPress: () => {
                  setEditing('book');
                  setEditTitle(book.title);
                },
              },
              { icon: 'images-outline', label: 'Galeriden fotoğraf ekle', hidden: !isTarget, onPress: () => gallery(book.id) },
              {
                icon: 'document-text-outline',
                label: 'İngilizce metin dersine dönüştür',
                onPress: async () => {
                  if (!(await confirmKindChange(book.title, 'language'))) return;
                  update((l) => setBookKind(l, book.id, 'language'));
                  if (isTarget) setCaptureTarget(null);
                },
              },
            ]}
          />
        ) : (
          <Row>
            {isTarget ? (
              <Btn variant="onHero" icon="camera-outline" label="Fotoğraf çek" disabled={busy} onPress={() => camera(book.id)} />
            ) : (
              <Btn variant="onHero" icon="locate-outline" label="Hedef ders yap" onPress={() => setCaptureTarget(book.id)} />
            )}
          </Row>
        )}
      </LinearGradient>

      <EmptyPagesNotice book={book} />

      {!days.length && (
        <Card>
          <EmptyState
            icon="camera-outline"
            title="Henüz fotoğraf yok"
            text={
              isTarget
                ? 'Derste ana ekrandaki "Fotoğraf çek" ile hocanın yazdıklarını çek. Her ders günü ayrı bölüm olur.'
                : 'Bu dersi hedef yap; derste ana ekrandan tek dokunuşla fotoğraf çekersin.'
            }
          />
        </Card>
      )}

      {days.map((sec) => {
        const photos = photoPages(sec);
        const notes = notesFor(sec.id);
        const g = gen[sec.id] ?? { status: 'idle' };
        const working = g.status === 'working';
        const n = Math.min(photos.length, MAX_NOTE_PHOTOS);
        const cost = quality === 'best' ? 0.12 + n * 0.0065 : 0.004 + n * 0.0002;
        return (
          <Card key={sec.id} style={{ gap: space.md }}>
            {editing === sec.id ? (
              titleEditor('Ders günü adı')
            ) : (
              <Row wrap={false}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={s.h3} numberOfLines={2}>
                    {sec.title}
                  </Text>
                  <Text style={s.caption}>{photos.length} fotoğraf</Text>
                </View>
                <IconBtn icon="ellipsis-vertical" label="Ders günü işlemleri" active={openMenu === sec.id} onPress={() => toggleMenu(sec.id)} />
              </Row>
            )}
            {openMenu === sec.id && (
              <MenuItems
                onDone={() => setOpenMenu(null)}
                items={[
                  {
                    icon: 'create-outline',
                    label: 'Konu adı ver',
                    onPress: () => {
                      setEditing(sec.id);
                      setEditTitle(sec.title);
                    },
                  },
                  { icon: 'images-outline', label: 'Bu güne galeriden fotoğraf ekle', onPress: () => addToDay(sec) },
                  {
                    icon: 'trash-outline',
                    label: 'Ders gününü sil',
                    danger: true,
                    onPress: async () => {
                      if (!(await confirmAsync(`"${sec.title}" ve içindeki ${sec.pageIds.length} fotoğraf kalıcı olarak silinsin mi?`))) return;
                      update((l) => {
                        // önce bu günün ders notunu, sonra günün kendisini sil
                        const [next, imgs] = notes ? deleteSection(l, book.id, notes.id) : [l, [] as string[]];
                        const [n2, imgs2] = deleteSection(next, book.id, sec.id);
                        return [n2, [...imgs, ...imgs2]];
                      });
                    },
                  },
                ]}
              />
            )}

            {/* Fotoğraf ızgarası */}
            <View style={ns.grid}>
              {photos.map((p, i) => (
                <PhotoThumb
                  key={p.id}
                  page={p}
                  label={`${sec.title}, fotoğraf ${i + 1}`}
                  sel={sel}
                  onOpen={() => nav({ name: 'page', pageId: p.id })}
                />
              ))}
            </View>

            {/* Çıkarılmış ders notu */}
            {notes && (
              <View style={ns.notesBox}>
                <Row wrap={false}>
                  <Ionicons name="document-text-outline" size={20} color={c.primary} />
                  <Text style={[s.label, { flex: 1 }]} numberOfLines={2}>
                    {notes.title}
                  </Text>
                </Row>
                {notes.pageIds.map((pid) => {
                  const p = lib.pages[pid];
                  if (!p) return null;
                  const heading = p.text.split('\n')[0];
                  return (
                    <Pressable
                      key={pid}
                      {...sel.pressProps(pid, () => nav({ name: 'page', pageId: pid }))}
                      accessibilityRole="button"
                      accessibilityLabel={`${heading}, oku`}
                      accessibilityState={{ selected: sel.isSelected(pid) }}
                      style={({ pressed }) => [ns.noteRow, (pressed || sel.isSelected(pid)) && { backgroundColor: c.card }]}
                    >
                      {sel.active && <SelectMark on={sel.isSelected(pid)} />}
                      <Text style={[s.body, { flex: 1 }]} numberOfLines={1}>
                        {heading}
                      </Text>
                      <Ionicons name="chevron-forward" size={18} color={c.textMuted} />
                    </Pressable>
                  );
                })}
              </View>
            )}

            {photos.length > 0 && panelFor !== sec.id && (
              <Row>
                <Btn
                  icon="sparkles-outline"
                  label={notes ? 'Ders notunu yeniden çıkar' : 'Ders notu çıkar'}
                  variant={notes ? 'ghost' : 'secondary'}
                  onPress={() => setPanelFor(sec.id)}
                />
              </Row>
            )}

            {/* Ders notu çıkarma: iki yol */}
            {panelFor === sec.id && (
              <View style={ns.panel}>
                <Row wrap={false}>
                  <Text style={[s.label, { flex: 1 }]}>Fotoğraflardan ders notu</Text>
                  <IconBtn icon="close" label="Kapat" onPress={() => setPanelFor(null)} />
                </Row>

                <View style={ns.option}>
                  <Text style={s.bodyMedium}>Ücretsiz · Claude uygulamasıyla</Text>
                  <Text style={s.caption}>
                    {photos.length} fotoğraf tek PDF olur, istem panoya kopyalanır. Paylaş menüsünden Claude'u seç, mesaj kutusuna
                    yapıştır ve gönder.
                  </Text>
                  <Row>
                    <Btn icon="share-outline" label="PDF hazırla ve paylaş" disabled={working} onPress={() => shareFree(sec)} />
                  </Row>
                </View>

                <View style={ns.option}>
                  <Text style={s.bodyMedium}>Uygulamada oluştur</Text>
                  <Text style={s.caption}>
                    Not bölümlere ayrılıp bu derse kaydedilir. Claude anahtarınla çalışır (Ayarlar); tahmini ücret ≈ $
                    {cost.toFixed(cost < 0.05 ? 3 : 2)}.
                    {photos.length > MAX_NOTE_PHOTOS ? ` İlk ${MAX_NOTE_PHOTOS} fotoğraf kullanılır.` : ''}
                  </Text>
                  <Segmented<NotesQuality>
                    value={quality}
                    onChange={setQuality}
                    options={[
                      { value: 'best', label: NOTES_MODELS.best.label },
                      { value: 'cheap', label: NOTES_MODELS.cheap.label },
                    ]}
                  />
                  {hasKey ? (
                    <Row>
                      <Btn variant="primary" icon="sparkles-outline" label="Oluştur" disabled={working} onPress={() => generate(sec)} />
                    </Row>
                  ) : (
                    <Row>
                      <Text style={[s.caption, { flex: 1 }]}>Önce Ayarlar → API anahtarları'na Claude anahtarını gir. Ücretsiz yol anahtarsız çalışır.</Text>
                      <Btn small variant="ghost" iconRight="arrow-forward" label="Ayarlar" onPress={() => nav({ name: 'settings' })} />
                    </Row>
                  )}
                </View>

                {working && (
                  <Row>
                    <ActivityIndicator color={c.primary} />
                    <Text style={s.caption}>{g.step}</Text>
                  </Row>
                )}
                {g.status === 'error' && <Text style={s.error}>{g.error}</Text>}
              </View>
            )}
          </Card>
        );
      })}
      {days.length > 0 && !sel.active && <Text style={[s.caption, { textAlign: 'center' }]}>Birden çok fotoğrafı silmek ya da taşımak için birine basılı tut.</Text>}
      <View style={{ height: sel.active ? 150 : 0 }} />
    </Screen>
  );
}

function PhotoThumb({ page, label, sel, onOpen }: { page: Page; label: string; sel: Selection; onOpen: () => void }) {
  const ns = useLocal();
  const [uri, setUri] = useState<string>();
  useEffect(() => {
    if (page.imageId) imageUri(page.imageId).then(setUri).catch(() => undefined);
  }, [page.imageId]);
  return (
    <Pressable
      {...sel.pressProps(page.id, onOpen)}
      accessibilityRole="imagebutton"
      accessibilityLabel={label}
      accessibilityState={{ selected: sel.isSelected(page.id) }}
      style={({ pressed }) => [ns.thumb, pressed && { opacity: 0.8 }, sel.isSelected(page.id) && ns.thumbOn]}
    >
      {uri ? <Reanimated.Image entering={FadeIn.duration(220)} source={{ uri }} style={ns.thumbImg} resizeMode="cover" /> : null}
      {sel.active && (
        <View style={ns.markPos}>
          <SelectMark onImage on={sel.isSelected(page.id)} />
        </View>
      )}
    </Pressable>
  );
}

const useLocal = makeStyles((c) => ({
  cover: { borderRadius: radius.lg + 4, padding: space.lg, gap: space.sm, overflow: 'hidden' },
  coverIcon: { position: 'absolute', right: -8, top: -10, transform: [{ rotate: '-10deg' }] },
  coverTitle: { color: c.onHero, fontSize: font.h1, fontFamily: ff.xbold, letterSpacing: -0.6 },
  coverMeta: { color: 'rgba(255,255,255,0.88)', fontSize: font.small, fontFamily: ff.semibold },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  // telefonda 3 sütun
  thumb: { width: '31.5%', aspectRatio: 3 / 4, borderRadius: radius.md, overflow: 'hidden', backgroundColor: c.cardAlt },
  thumbImg: { width: '100%', height: '100%' },
  thumbOn: { borderWidth: 3, borderColor: c.primary },
  markPos: { position: 'absolute', top: 6, right: 6 },
  addTile: { alignItems: 'center', justifyContent: 'center', gap: 2, borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.border },
  notesBox: { gap: space.xs, padding: space.md, borderRadius: radius.md, backgroundColor: c.primarySoft },
  noteRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44, paddingHorizontal: space.sm, borderRadius: radius.sm },
  panel: { gap: space.md, padding: space.md, borderRadius: radius.md, backgroundColor: c.cardAlt },
  option: { gap: space.sm, padding: space.md, borderRadius: radius.md, backgroundColor: c.card, borderWidth: 1, borderColor: c.border },
}));
