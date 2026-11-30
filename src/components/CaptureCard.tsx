// Ana ekranın en üstü: "derste kayıt". Hedef ders bir kez seçilir; sonra tek dokunuşla kamera açılır,
// fotoğraflar o dersin bugünkü bölümüne gider. Hedef değişmedikçe her açılışta aynı ders.
import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { useLibrary } from '../library/LibraryContext';
import { bookPageCount, dayKey, isNotesBook } from '../library/model';
import type { Navigate } from '../navigation';
import { setCaptureTarget, useCaptureTarget } from '../notes/captureTarget';
import { useQuickCapture } from '../notes/useQuickCapture';
import { makeStyles, radius, space, useTheme } from '../theme';
import { Btn, Card, Chip, Row, useStyles } from './ui';

export function CaptureCard({ nav, onNewCourse }: { nav: Navigate; onNewCourse: () => void }) {
  const s = useStyles();
  const cs = useLocal();
  const { c } = useTheme();
  const { lib } = useLibrary();
  const targetId = useCaptureTarget();
  const { camera, gallery, busy } = useQuickCapture();
  const [choosing, setChoosing] = useState(false);

  const notesBooks = lib.books.filter(isNotesBook);
  const target = notesBooks.find((b) => b.id === targetId);
  if (!notesBooks.length) return null; // fotoğraf notu dersi yoksa bu kart gereksiz

  const today = target?.sections.find((x) => x.day === dayKey() && !x.notesOf);
  const todayCount = today?.pageIds.length ?? 0;

  const picker = (
    <View style={{ gap: space.sm }}>
      <Text style={s.caption}>{target ? 'Hedef dersi değiştir:' : 'Derste fotoğrafların hangi derse gitsin?'}</Text>
      <Row>
        {notesBooks.map((b) => (
          <Chip
            key={b.id}
            label={b.title}
            active={b.id === targetId}
            onPress={() => {
              setCaptureTarget(b.id);
              setChoosing(false);
            }}
          />
        ))}
        <Chip label="Yeni ders" icon="add" active={false} onPress={onNewCourse} />
      </Row>
    </View>
  );

  return (
    <Card elevation={2} style={cs.card}>
      <View style={cs.stripe} />
      <Row wrap={false}>
        <View style={cs.iconTile}>
          <Ionicons name="camera" size={22} color={c.primary} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={s.eyebrow}>Derste kayıt</Text>
          {target ? (
            <Pressable
              onPress={() => nav({ name: 'book', bookId: target.id })}
              accessibilityRole="link"
              accessibilityLabel={`Hedef ders ${target.title}, aç`}
            >
              <Text style={s.h3} numberOfLines={1}>
                {target.title}
              </Text>
              <Text style={s.caption}>
                {todayCount ? `Bugün ${todayCount} fotoğraf` : 'Bugün henüz fotoğraf yok'} · toplam {bookPageCount(target)}
              </Text>
            </Pressable>
          ) : (
            <Text style={s.h3}>Hedef ders seç</Text>
          )}
        </View>
        {target && !choosing && <Btn small variant="ghost" icon="swap-horizontal" label="Değiştir" onPress={() => setChoosing(true)} />}
      </Row>

      {(!target || choosing) && picker}

      {target && !choosing && (
        <Row wrap={false}>
          <View style={{ flex: 1 }}>
            <Btn variant="primary" icon="camera-outline" label="Fotoğraf çek" disabled={busy} onPress={() => camera(target.id)} />
          </View>
          <Btn icon="images-outline" label="Galeri" disabled={busy} onPress={() => gallery(target.id)} />
          {busy && <ActivityIndicator color={c.primary} />}
        </Row>
      )}
      {target && !choosing && (
        <Text style={s.caption}>Seri çekim: bitirmek için geri tuşu.</Text>
      )}
    </Card>
  );
}

const useLocal = makeStyles((c) => ({
  card: { overflow: 'hidden', paddingLeft: space.lg + 6 },
  stripe: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 6, backgroundColor: c.primary },
  iconTile: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: c.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
