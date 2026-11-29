// Dinleme kartı: o an okunan parça, oynatma düğmeleri ve karakter → ses seçimi.
// Ses seçimi ders (kitap) düzeyinde saklanır: bir karakter tüm sayfalarda aynı sesle konuşur.
import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { useLibrary } from '../library/LibraryContext';
import { setCastVoice, setNarratorVoice, voiceFor, type Book, type CastMember } from '../library/model';
import type { Listen } from '../speech/useListen';
import { NARRATOR, VOICES, isNarrator, voiceLabel, type Gender } from '../speech/voices';
import { ff, font, makeStyles, radius, shadow, space, useTheme } from '../theme';
import { Btn, Chip, IconBtn, Row } from './ui';

const STATUS: Record<string, string> = {
  preparing: 'Konuşmacılar belirleniyor…',
  loading: 'Ses hazırlanıyor…',
  paused: 'Duraklatıldı',
};

const GENDER_ICON: Record<Gender, React.ComponentProps<typeof Ionicons>['name']> = {
  male: 'male',
  female: 'female',
  unknown: 'help-circle-outline',
};

export function ListenPanel({ listen, book, onClose }: { listen: Listen; book: Book; onClose: () => void }) {
  const s = useLocal();
  const { c } = useTheme();
  const { update } = useLibrary();
  const [castOpen, setCastOpen] = useState(false);
  const { state, segments } = listen;
  const cur = segments?.[state.index];
  const busy = state.status === 'preparing' || state.status === 'loading';
  const playing = state.status === 'playing';

  // önce bu sayfada konuşanlar, sonra dersin diğer karakterleri
  const here = new Set((segments ?? []).filter((x) => !isNarrator(x.speaker)).map((x) => x.speaker.toLowerCase()));
  const cast = [...(book.cast ?? [])].sort(
    (a, b) => Number(here.has(b.name.toLowerCase())) - Number(here.has(a.name.toLowerCase()))
  );

  const pick = (who: CastMember | 'narrator', voice: string) => {
    update((l) => (who === 'narrator' ? setNarratorVoice(l, book.id, voice) : setCastVoice(l, book.id, who.name, voice)));
    listen.sample(voice);
  };

  const onMain = () => {
    if (playing) listen.pause();
    else if (state.status === 'paused') listen.resume();
    else listen.play(state.status === 'error' ? state.index : 0);
  };

  return (
    <View style={s.panel} accessibilityLiveRegion="polite">
      <View style={s.accent} />
      <Row wrap={false}>
        <Ionicons name="headset" size={20} color={c.primary} />
        <Text style={[s.title, { flex: 1 }]}>
          Dinle
          {!!segments && state.status !== 'idle' && (
            <Text style={s.muted}>
              {'  '}
              {state.index + 1}/{segments.length}
            </Text>
          )}
        </Text>
        <IconBtn icon="people-outline" label="Karakter sesleri" active={castOpen} onPress={() => setCastOpen((x) => !x)} />
        <IconBtn icon="close" label="Dinlemeyi kapat" onPress={onClose} />
      </Row>

      {cur && state.status !== 'idle' && (
        <View style={{ gap: 2 }}>
          <Text style={s.speaker}>
            {isNarrator(cur.speaker) ? 'Anlatıcı' : cur.speaker}
            <Text style={s.muted}>  ·  {voiceLabel(voiceFor(book, cur.speaker))}</Text>
          </Text>
          <Text style={s.line} numberOfLines={3}>
            {cur.text}
          </Text>
        </View>
      )}
      {state.status === 'idle' && (
        <Text style={s.muted}>
          {segments ? `${segments.length} parça hazır.` : 'Sayfa ilk dinlemede konuşmacılara bölünür.'} Her karakter ders
          boyunca kendi sesiyle konuşur.
        </Text>
      )}
      {!!STATUS[state.status] && (
        <Row>
          {busy && <ActivityIndicator size="small" color={c.primary} />}
          <Text style={s.muted}>
            {state.status === 'loading' && listen.waiting
              ? 'Ses servisinin dakika sınırı: birkaç saniye bekleniyor…'
              : STATUS[state.status]}
          </Text>
        </Row>
      )}
      {state.status === 'error' && <Text style={s.error}>{state.error}</Text>}

      <Row wrap={false} style={{ justifyContent: 'center' }}>
        <IconBtn
          icon="play-skip-back"
          label="Önceki parça"
          disabled={!segments || state.index === 0 || state.status === 'idle'}
          onPress={() => listen.play(state.index - 1)}
        />
        <Btn
          variant="primary"
          icon={playing ? 'pause' : 'play'}
          label={playing ? 'Duraklat' : state.status === 'paused' ? 'Devam' : state.status === 'error' ? 'Tekrar dene' : 'Dinle'}
          disabled={busy}
          onPress={onMain}
        />
        <IconBtn
          icon="play-skip-forward"
          label="Sonraki parça"
          disabled={!segments || state.index >= segments.length - 1 || state.status === 'idle'}
          onPress={() => listen.play(state.index + 1)}
        />
        {state.status !== 'idle' && <IconBtn icon="stop" label="Durdur" onPress={listen.stop} />}
      </Row>

      {castOpen && (
        <ScrollView style={{ maxHeight: 280 }} contentContainerStyle={{ gap: space.md }}>
          <Text style={s.muted}>Bir sese dokununca kısa bir örnek çalar. Seçim bu dersin tüm sayfalarında geçerli.</Text>
          <VoiceRow name="Anlatıcı" gender="unknown" voice={book.narratorVoice ?? voiceFor(book, NARRATOR)} onPick={(v) => pick('narrator', v)} />
          {cast.map((m) => (
            <VoiceRow key={m.name} name={m.name} gender={m.gender} voice={m.voice} onPick={(v) => pick(m, v)} />
          ))}
          {!cast.length && <Text style={s.muted}>Karakterler ilk dinlemeden sonra burada görünür.</Text>}
        </ScrollView>
      )}
    </View>
  );
}

function VoiceRow(props: { name: string; gender: Gender; voice: string; onPick: (v: string) => void }) {
  const s = useLocal();
  const { c } = useTheme();
  return (
    <View style={s.castRow}>
      <Row>
        <Ionicons name={GENDER_ICON[props.gender]} size={16} color={c.textMuted} />
        <Text style={s.speaker}>{props.name}</Text>
      </Row>
      <Row>
        {VOICES.map((v) => (
          <Chip key={v.id} small label={v.label} active={props.voice === v.id} onPress={() => props.onPick(v.id)} />
        ))}
      </Row>
    </View>
  );
}

const useLocal = makeStyles((c) => ({
  panel: {
    backgroundColor: c.card,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: radius.lg,
    padding: space.lg,
    paddingTop: space.md,
    gap: space.sm,
    overflow: 'hidden',
    ...shadow(c, 3),
  },
  accent: { position: 'absolute', top: 0, left: 0, right: 0, height: 4, backgroundColor: c.primary },
  title: { fontSize: font.h3, fontFamily: ff.bold, color: c.text },
  speaker: { fontSize: font.body, fontFamily: ff.bold, color: c.text },
  line: { fontSize: font.body, fontFamily: ff.read, color: c.text, lineHeight: 24 },
  muted: { fontSize: font.small, fontFamily: ff.regular, color: c.textMuted, lineHeight: 20 },
  error: { fontSize: font.small, fontFamily: ff.medium, color: c.danger },
  castRow: { gap: space.xs, borderTopWidth: 1, borderColor: c.border, paddingTop: space.sm },
}));
