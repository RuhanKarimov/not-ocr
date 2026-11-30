// Ders (kitap) ekranı = içindekiler: bölümler sırayla, sayfalar kitap boyunca numaralı.
import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Reanimated, { FadeIn } from 'react-native-reanimated';
import { EmptyPagesNotice } from '../components/EmptyPagesNotice';
import { MenuItems } from '../components/Menu';
import { PeekPreview, SelectMark, SelectionBar, useSelection } from '../components/Selection';
import { Btn, Card, Chip, EmptyState, Field, Header, IconBtn, ItemRow, Row, Screen, useStyles } from '../components/ui';
import { useLibrary } from '../library/LibraryContext';
import {
  addSection,
  bookPageCount,
  deletePage,
  deletePages,
  deleteSection,
  movePage,
  movePageTo,
  moveSection,
  pageTitle,
  renameBook,
  renameSection,
  setBookKind,
} from '../library/model';
import { setCaptureTarget, useCaptureTarget } from '../notes/captureTarget';
import { confirmKindChange } from '../notes/kind';
import type { Navigate } from '../navigation';
import { LinearGradient } from 'expo-linear-gradient';
import { coverColors, ff, font, icon, makeStyles, radius, shadow, space, useNarrow, useTheme } from '../theme';
import { confirmAsync } from '../utils/confirm';

export default function BookScreen({ bookId, nav }: { bookId: string; nav: Navigate }) {
  const s = useStyles();
  const bs = useLocal();
  const { c } = useTheme();
  const { lib, update } = useLibrary();
  const book = lib.books.find((b) => b.id === bookId);
  const [newSection, setNewSection] = useState('');
  const [editing, setEditing] = useState<string | null>(null); // bölüm id ya da 'book'
  const [editTitle, setEditTitle] = useState('');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [moving, setMoving] = useState<string | null>(null); // taşınan sayfa id
  const [menuFor, setMenuFor] = useState<string | null>(null); // dar ekranda işlemleri açık sayfa
  const narrow = useNarrow();
  const sel = useSelection();
  const [openMenu, setOpenMenu] = useState<string | null>(null); // 'book' ya da bölüm id
  const toggleMenu = (id: string) => setOpenMenu((m) => (m === id ? null : id));
  const captureTarget = useCaptureTarget();

  if (!book) {
    return (
      <Screen>
        <EmptyState
          icon="alert-circle-outline"
          title="Ders bulunamadı"
          action={<Btn label="Derslere dön" onPress={() => nav({ name: 'library' })} />}
        />
      </Screen>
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
  const titleEditor = (label: string) => (
    <Row wrap={false}>
      <Field
        style={{ flex: 1 }}
        value={editTitle}
        onChangeText={setEditTitle}
        autoFocus
        onSubmitEditing={saveTitle}
        accessibilityLabel={label}
      />
      <Btn small variant="primary" label="Kaydet" onPress={saveTitle} />
      <IconBtn icon="close" label="Vazgeç" onPress={() => setEditing(null)} />
    </Row>
  );

  const createSection = () => {
    if (!newSection.trim()) return;
    update((l) => addSection(l, book.id, newSection)[0]);
    setNewSection('');
  };

  let pageNo = 0; // kitap boyunca sayfa numarası
  const total = bookPageCount(book);

  const [coverFrom, coverTo] = coverColors(book.id + book.title);
  const firstPage = book.sections.flatMap((x) => x.pageIds)[0];

  return (
    <Screen
      footer={
        <>
          <SelectionBar sel={sel} />
          <PeekPreview pageId={sel.peek} />
        </>
      }
    >
      <Header back={{ label: 'Dersler', onPress: () => nav({ name: 'library' }) }} title="" />
      {/* Kapak */}
      <LinearGradient colors={[coverFrom, coverTo]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[bs.cover, shadow(c, 2)]}>
        <Ionicons name="book" size={120} color="rgba(255,255,255,0.12)" style={bs.coverIcon} />
        {editing === 'book' ? (
          <View style={{ backgroundColor: c.card, borderRadius: radius.md, padding: space.sm }}>{titleEditor('Ders adı')}</View>
        ) : (
          <Row wrap={false} style={{ alignItems: 'flex-start' }}>
            <Text style={[bs.coverTitle, { flex: 1 }]} accessibilityRole="header">
              {book.title}
            </Text>
            <IconBtn icon="ellipsis-vertical" tone="onHero" label="Ders işlemleri" active={openMenu === 'book'} onPress={() => toggleMenu('book')} />
          </Row>
        )}
        <Text style={bs.coverMeta}>
          İngilizce metin · {book.sections.length} bölüm · {total} sayfa
        </Text>
        {openMenu === 'book' && (
          <MenuItems
            onHero
            onDone={() => setOpenMenu(null)}
            items={[
              { icon: 'create-outline', label: 'Adını değiştir', onPress: () => startEdit('book', book.title) },
              {
                icon: 'camera-outline',
                label: 'Fotoğraf notları dersine dönüştür',
                onPress: async () => {
                  if (!(await confirmKindChange(book.title, 'notes'))) return;
                  update((l) => setBookKind(l, book.id, 'notes'));
                  if (!lib.books.some((b) => b.id === captureTarget && b.kind === 'notes')) setCaptureTarget(book.id);
                },
              },
            ]}
          />
        )}
        {!!firstPage && openMenu !== 'book' && (
          <Row>
            <Btn variant="onHero" icon="play" label="Baştan oku" onPress={() => nav({ name: 'page', pageId: firstPage })} />
          </Row>
        )}
      </LinearGradient>

      <EmptyPagesNotice book={book} />

      <Text style={s.h3} accessibilityRole="header">
        İçindekiler
      </Text>

      {book.sections.map((sec, si) => {
        const isCollapsed = collapsed[sec.id];
        const firstNo = pageNo + 1;
        pageNo += sec.pageIds.length;
        const range =
          sec.pageIds.length === 0
            ? 'boş'
            : sec.pageIds.length === 1
              ? `s. ${firstNo}`
              : `s. ${firstNo}–${firstNo + sec.pageIds.length - 1}`;
        return (
          <Card key={sec.id} style={{ padding: 0, gap: 0, overflow: 'hidden' }}>
            {/* Bölüm başlığı */}
            <View style={bs.sectionHead}>
              {editing === sec.id ? (
                titleEditor('Bölüm adı')
              ) : (
                <View style={{ gap: space.sm }}>
                  <Row wrap={false}>
                    <Pressable
                      onPress={() => setCollapsed((x) => ({ ...x, [sec.id]: !x[sec.id] }))}
                      accessibilityRole="button"
                      accessibilityState={{ expanded: !isCollapsed }}
                      accessibilityLabel={`${si + 1}. bölüm ${sec.title}, ${sec.pageIds.length} sayfa`}
                      style={[bs.sectionTitleBtn, { flex: 1 }]}
                    >
                      <Ionicons name={isCollapsed ? 'chevron-forward' : 'chevron-down'} size={icon.md} color={c.textMuted} />
                      <View style={[bs.secNo, { backgroundColor: coverFrom }]}>
                        <Text style={bs.secNoText}>{si + 1}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={s.h3} numberOfLines={2}>
                          {sec.title}
                        </Text>
                        <Text style={s.caption}>
                          {sec.pageIds.length} sayfa · {range}
                        </Text>
                      </View>
                    </Pressable>
                    <IconBtn icon="ellipsis-vertical" label="Bölüm işlemleri" active={openMenu === sec.id} onPress={() => toggleMenu(sec.id)} />
                  </Row>
                  {openMenu === sec.id && (
                    <MenuItems
                      onDone={() => setOpenMenu(null)}
                      items={[
                        { icon: 'create-outline', label: 'Adını değiştir', onPress: () => startEdit(sec.id, sec.title) },
                        { icon: 'arrow-up', label: 'Yukarı taşı', hidden: si === 0, onPress: () => update((l) => moveSection(l, book.id, sec.id, -1)) },
                        {
                          icon: 'arrow-down',
                          label: 'Aşağı taşı',
                          hidden: si === book.sections.length - 1,
                          onPress: () => update((l) => moveSection(l, book.id, sec.id, 1)),
                        },
                        {
                          icon: 'trash-outline',
                          label: 'Bölümü sil',
                          danger: true,
                          hidden: book.sections.length < 2,
                          onPress: async () => {
                            if (await confirmAsync(`"${sec.title}" bölümü ve içindeki ${sec.pageIds.length} sayfa kalıcı olarak silinsin mi?`))
                              update((l) => deleteSection(l, book.id, sec.id));
                          },
                        },
                        {
                          // tek bölüm silinemez (sayfaların kaydedileceği yer kalmalı); içini boşaltmak mümkün
                          icon: 'trash-outline',
                          label: 'Bölümdeki tüm sayfaları sil',
                          danger: true,
                          hidden: book.sections.length > 1 || !sec.pageIds.length,
                          onPress: async () => {
                            if (await confirmAsync(`"${sec.title}" bölümündeki ${sec.pageIds.length} sayfa kalıcı olarak silinsin mi? Bölüm boş olarak kalır.`))
                              update((l) => deletePages(l, sec.pageIds));
                          },
                        },
                      ]}
                    />
                  )}
                </View>
              )}
            </View>

            {/* Sayfalar */}
            {!isCollapsed && (
              <Reanimated.View entering={FadeIn.duration(180)}>
                {sec.pageIds.map((pid, pi) => {
                  const p = lib.pages[pid];
                  if (!p) return null;
                  const no = firstNo + pi;
                  const pageActions = (
                    <>
                      <IconBtn icon="arrow-up" label="Sayfayı yukarı taşı" disabled={pi === 0} onPress={() => update((l) => movePage(l, pid, -1))} />
                      <IconBtn
                        icon="arrow-down"
                        label="Sayfayı aşağı taşı"
                        disabled={pi === sec.pageIds.length - 1}
                        onPress={() => update((l) => movePage(l, pid, 1))}
                      />
                      <IconBtn
                        icon="swap-horizontal"
                        label="Başka bölüme taşı"
                        tone={moving === pid ? 'primary' : 'default'}
                        onPress={() => setMoving(moving === pid ? null : pid)}
                      />
                      <IconBtn
                        icon="trash-outline"
                        tone="danger"
                        label="Sayfayı sil"
                        onPress={async () => {
                          if (await confirmAsync(`"${pageTitle(p)}" sayfası kalıcı olarak silinsin mi?`))
                            update((l) => deletePage(l, pid));
                        }}
                      />
                    </>
                  );
                  return (
                    <View key={pid} style={bs.pageRowWrap}>
                      <Row wrap={false}>
                        <Pressable
                          {...sel.pressProps(pid, () => nav({ name: 'page', pageId: pid }))}
                          accessibilityRole="button"
                          accessibilityLabel={`Sayfa ${no}: ${pageTitle(p)}, oku`}
                          accessibilityState={{ selected: sel.isSelected(pid) }}
                          style={({ hovered, pressed }: any) => [
                            bs.pageRow,
                            (hovered || pressed || sel.isSelected(pid)) && bs.pageRowHover,
                          ]}
                        >
                          {sel.active ? <SelectMark on={sel.isSelected(pid)} /> : <Text style={bs.pageNo}>{no}</Text>}
                          <Text style={[s.body, { flex: 1 }]} numberOfLines={1}>
                            {pageTitle(p)}
                          </Text>
                          {p.imageId && <Ionicons name="image-outline" size={icon.sm} color={c.textMuted} />}
                        </Pressable>
                        {sel.active ? null : narrow ? (
                          <IconBtn
                            icon="ellipsis-horizontal"
                            label="Sayfa işlemleri"
                            tone={menuFor === pid ? 'primary' : 'default'}
                            onPress={() => {
                              setMenuFor(menuFor === pid ? null : pid);
                              if (moving === pid) setMoving(null);
                            }}
                          />
                        ) : (
                          pageActions
                        )}
                      </Row>
                      {narrow && menuFor === pid && (
                        <View style={{ paddingBottom: space.sm }}>
                          <MenuItems
                            onDone={() => setMenuFor(null)}
                            items={[
                              { icon: 'arrow-up', label: 'Yukarı taşı', hidden: pi === 0, onPress: () => update((l) => movePage(l, pid, -1)) },
                              {
                                icon: 'arrow-down',
                                label: 'Aşağı taşı',
                                hidden: pi === sec.pageIds.length - 1,
                                onPress: () => update((l) => movePage(l, pid, 1)),
                              },
                              { icon: 'swap-horizontal', label: 'Başka derse ya da bölüme taşı', onPress: () => setMoving(pid) },
                              {
                                icon: 'trash-outline',
                                label: 'Sayfayı sil',
                                danger: true,
                                onPress: async () => {
                                  if (await confirmAsync(`"${pageTitle(p)}" sayfası kalıcı olarak silinsin mi?`)) update((l) => deletePage(l, pid));
                                },
                              },
                            ]}
                          />
                        </View>
                      )}
                      {moving === pid && (
                        <View style={bs.movePanel}>
                          <Text style={s.caption}>Hangi bölüme taşınsın? (hedefin sonuna eklenir)</Text>
                          {lib.books.map((tb) => (
                            <View key={tb.id} style={{ gap: space.xs }}>
                              <Text style={s.label}>{tb.title}</Text>
                              <Row>
                                {tb.sections.map((ts) => (
                                  <Chip
                                    key={ts.id}
                                    small
                                    label={ts.title}
                                    active={tb.id === book.id && ts.id === sec.id}
                                    onPress={() => {
                                      update((l) => movePageTo(l, pid, tb.id, ts.id));
                                      setMoving(null);
                                    }}
                                  />
                                ))}
                              </Row>
                            </View>
                          ))}
                        </View>
                      )}
                    </View>
                  );
                })}
                {!sec.pageIds.length && (
                  <Text style={[s.caption, { paddingHorizontal: space.lg, paddingTop: space.md }]}>
                    Bu bölümde henüz sayfa yok.
                  </Text>
                )}
                <View style={{ padding: space.md }}>
                  <Btn
                    small
                    variant="ghost"
                    icon="add"
                    label="Bu bölüme sayfa ekle"
                    onPress={() => nav({ name: 'import', bookId: book.id, sectionId: sec.id })}
                  />
                </View>
              </Reanimated.View>
            )}
          </Card>
        );
      })}

      {total > 0 && !sel.active && (
        <Text style={[s.caption, { textAlign: 'center' }]}>Birden çok sayfayı silmek ya da taşımak için birine basılı tut.</Text>
      )}
      <Card>
        <Text style={s.label}>Yeni bölüm (konu başlığı)</Text>
        <Row wrap={false}>
          <Field
            style={{ flex: 1 }}
            value={newSection}
            onChangeText={setNewSection}
            placeholder="ör. 3. Hücre Bölünmesi"
            onSubmitEditing={createSection}
            accessibilityLabel="Yeni bölüm adı"
          />
          <Btn icon="add" label="Ekle" onPress={createSection} disabled={!newSection.trim()} />
        </Row>
      </Card>
      <View style={{ height: sel.active ? 150 : 0 }} />
    </Screen>
  );
}

const useLocal = makeStyles((c) => ({
  sectionHead: { padding: space.sm, paddingLeft: space.md, backgroundColor: c.cardAlt, borderBottomWidth: 1, borderColor: c.border },
  sectionTitleBtn: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44 },
  secNo: {
    minWidth: 28,
    height: 28,
    borderRadius: radius.pill,
    backgroundColor: c.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  secNoText: { color: '#fff', fontFamily: ff.bold, fontSize: font.small },
  cover: { borderRadius: radius.lg + 4, padding: space.lg, gap: space.sm, overflow: 'hidden' },
  coverIcon: { position: 'absolute', right: -10, top: -14, transform: [{ rotate: '-12deg' }] },
  coverTitle: { color: '#fff', fontSize: font.h1, fontFamily: ff.xbold, letterSpacing: -0.6 },
  coverMeta: { color: 'rgba(255,255,255,0.88)', fontSize: font.small, fontFamily: ff.semibold },
  pageRowWrap: { paddingHorizontal: space.sm, borderBottomWidth: 1, borderColor: c.border },
  pageRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 48,
    paddingHorizontal: space.sm,
    borderRadius: radius.sm,
  },
  pageRowHover: { backgroundColor: c.primarySoft },
  pageNo: { minWidth: 28, color: c.textMuted, fontSize: font.small, fontFamily: ff.semibold, fontVariant: ['tabular-nums'] },
  movePanel: {
    margin: space.sm,
    marginTop: 0,
    padding: space.md,
    gap: space.sm,
    borderRadius: radius.sm,
    backgroundColor: c.primarySoft,
  },
}));
