// Ayarlar: görünüm (tema, vurgu rengi, okuma zemini, yazı boyutu), sunucu durumu, kısayollar.
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { apiBase, getCapabilities, type Capabilities } from '../api/client';
import { ApiKeysCard } from '../components/ApiKeysCard';
import { Badge, Btn, Card, Header, IconBtn, Row, Screen, Segmented, useStyles } from '../components/ui';
import type { Navigate } from '../navigation';
import { loadSettings } from '../settings';
import {
  ACCENT_LABEL,
  PAPER_LABEL,
  accentSwatch,
  ff,
  font,
  makeStyles,
  paperSwatch,
  radius,
  space,
  useAppearance,
  useTheme,
  type Accent,
  type Paper,
  type ThemeMode,
} from '../theme';
import { READING_SIZES, loadReading, saveReadingSize } from '../utils/lastRead';

const ACCENTS: Accent[] = ['indigo', 'ocean', 'mint', 'rose'];
const PAPERS: Paper[] = ['white', 'sepia', 'gray'];

export default function SettingsScreen({ nav }: { nav: Navigate }) {
  const s = useStyles();
  const ss = useLocal();
  const { c, isDark } = useTheme();
  const { appearance, setAppearance } = useAppearance();
  const [size, setSize] = useState(() => loadReading().size);
  const [caps, setCaps] = useState<Capabilities | null>(null);
  const apiUrl = loadSettings().apiUrl;

  const refreshCaps = () => getCapabilities(apiUrl).then(setCaps);
  useEffect(() => {
    refreshCaps();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiUrl]);

  const sizeIdx = Math.max(0, READING_SIZES.indexOf(size as (typeof READING_SIZES)[number]));
  const changeSize = (d: -1 | 1) => {
    const n = READING_SIZES[Math.min(READING_SIZES.length - 1, Math.max(0, sizeIdx + d))];
    setSize(n);
    saveReadingSize(n);
  };

  return (
    <Screen>
      <Header title="Ayarlar" subtitle="Görünüm ve okuma tercihlerin bu cihazda saklanır." />

      {/* Görünüm */}
      <Card>
        <Text style={s.h3} accessibilityRole="header">
          Görünüm
        </Text>
        <View style={{ gap: space.sm }}>
          <Text style={s.label}>Tema</Text>
          <Segmented<ThemeMode>
            value={appearance.mode}
            onChange={(mode) => setAppearance({ mode })}
            options={[
              { value: 'system', label: 'Sistem' },
              { value: 'light', label: 'Açık' },
              { value: 'dark', label: 'Koyu' },
            ]}
          />
        </View>

        <View style={{ gap: space.sm }}>
          <Text style={s.label}>Vurgu rengi</Text>
          <View style={ss.swatchRow} accessibilityRole="radiogroup">
            {ACCENTS.map((a) => {
              const on = appearance.accent === a;
              const sw = accentSwatch(a, isDark);
              return (
                <Pressable
                  key={a}
                  onPress={() => setAppearance({ accent: a })}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={`Vurgu rengi ${ACCENT_LABEL[a]}`}
                  style={({ hovered }: any) => [ss.swatchItem, on && { borderColor: sw.primary, backgroundColor: c.cardAlt }, hovered && !on && { backgroundColor: c.cardAlt }]}
                >
                  <View style={[ss.swatch, { backgroundColor: sw.primary }]}>
                    {on && <Ionicons name="checkmark" size={20} color={isDark ? c.bg : '#fff'} />}
                  </View>
                  <Text style={[ss.swatchLabel, on && { color: c.text, fontFamily: ff.bold }]}>{ACCENT_LABEL[a]}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </Card>

      {/* Okuma */}
      <Card>
        <Text style={s.h3} accessibilityRole="header">
          Okuma
        </Text>
        <View style={{ gap: space.sm }}>
          <Text style={s.label}>Sayfa zemini</Text>
          <View style={ss.swatchRow} accessibilityRole="radiogroup">
            {PAPERS.map((p) => {
              const on = appearance.paper === p;
              const [bg, fg] = paperSwatch(p, isDark);
              return (
                <Pressable
                  key={p}
                  onPress={() => setAppearance({ paper: p })}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={`Sayfa zemini ${PAPER_LABEL[p]}`}
                  style={[ss.paperItem, { backgroundColor: bg }, on && { borderColor: c.primary, borderWidth: 2.5 }]}
                >
                  <Text style={[ss.paperSample, { color: fg }]}>Aa</Text>
                  <Text style={[ss.paperLabel, { color: fg }]}>{PAPER_LABEL[p]}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={{ gap: space.sm }}>
          <Text style={s.label}>Yazı boyutu</Text>
          <Row wrap={false}>
            <IconBtn icon="remove" label="Yazıyı küçült" disabled={sizeIdx === 0} onPress={() => changeSize(-1)} />
            <View style={[ss.preview, { backgroundColor: c.paper }]}>
              <Text style={{ fontFamily: ff.read, fontSize: size, lineHeight: Math.round(size * 1.6), color: c.paperText }} numberOfLines={2}>
                The nucleus controls cell activities.
              </Text>
            </View>
            <IconBtn
              icon="add"
              label="Yazıyı büyüt"
              disabled={sizeIdx === READING_SIZES.length - 1}
              onPress={() => changeSize(1)}
            />
          </Row>
          <Text style={s.caption}>{size} px · okuma ekranında A− / A+ ile de değişir</Text>
        </View>
      </Card>

      {/* Kendi API anahtarların (sunucusuz kullanım) */}
      <ApiKeysCard onSaved={refreshCaps} />

      {/* Durum: özellikler kendi anahtarınla ya da sunucuyla açık */}
      <Card>
        <Text style={s.h3} accessibilityRole="header">
          Bağlantı
        </Text>
        <Row>
          <Badge
            icon={caps?.online ? 'cloud-done-outline' : 'cloud-offline-outline'}
            label={!caps ? 'Kontrol ediliyor…' : caps.online ? 'Sunucu bağlı' : 'Sunucu yok'}
            tone={!caps ? 'muted' : caps.online ? 'success' : caps.direct ? 'muted' : 'danger'}
          />
          {(caps?.online || caps?.direct) && (
            <>
              <Badge label={`Kelime anlamı ${caps.define ? 'açık' : 'kapalı'}`} tone={caps.define ? 'primary' : 'warning'} />
              <Badge label={`Google Vision ${caps.vision ? 'açık' : 'kapalı'}`} tone={caps.vision ? 'primary' : 'muted'} />
              <Badge label={`Seslendirme ${caps.tts ? 'açık' : 'kapalı'}`} tone={caps.tts ? 'primary' : 'muted'} />
            </>
          )}
        </Row>
        <Text style={s.caption}>{apiBase(apiUrl)}</Text>
        <Btn small variant="ghost" icon="options-outline" label="OCR ayarları (Not ekle ekranında)" onPress={() => nav({ name: 'import' })} />
      </Card>

      {/* Kısayollar (telefonda klavye yok) */}
      {Platform.OS === 'web' && <Card>
        <Text style={s.h3} accessibilityRole="header">
          Klavye kısayolları (web)
        </Text>
        {[
          ['← →', 'Okurken önceki / sonraki sayfa'],
          ['Esc', 'Anlam kartını kapat'],
          ['Ctrl + V', 'Not ekle ekranında görsel yapıştır'],
        ].map(([k, d]) => (
          <Row key={k} wrap={false}>
            <View style={ss.kbd}>
              <Text style={ss.kbdText}>{k}</Text>
            </View>
            <Text style={[s.body, { flex: 1 }]}>{d}</Text>
          </Row>
        ))}
      </Card>}
    </Screen>
  );
}

const useLocal = makeStyles((c) => ({
  swatchRow: { flexDirection: 'row', gap: space.xs },
  swatchItem: {
    alignItems: 'center',
    gap: 6,
    padding: space.sm,
    paddingHorizontal: space.xs,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: 'transparent',
    flex: 1, // dört renk telefonda tek satıra sığsın
    maxWidth: 96,
  },
  swatch: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  swatchLabel: { fontSize: font.small, fontFamily: ff.medium, color: c.textMuted },
  paperItem: {
    width: 92,
    height: 76,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: c.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  paperSample: { fontFamily: ff.readSemi, fontSize: 22 },
  paperLabel: { fontFamily: ff.semibold, fontSize: font.caption },
  preview: { flex: 1, borderRadius: radius.md, padding: space.md, borderWidth: 1, borderColor: c.border, minHeight: 64, justifyContent: 'center' },
  kbd: {
    minWidth: 64,
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: space.sm,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderBottomWidth: 3,
    borderColor: c.border,
    backgroundColor: c.cardAlt,
  },
  kbdText: { fontFamily: ff.bold, fontSize: font.small, color: c.text },
}));
