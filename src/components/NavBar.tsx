// Uygulama gezinmesi: telefonda altta sekme çubuğu, geniş ekranda üstte logo + sekmeler.
// Okuma ekranında gizlenir (odak metinde kalsın).
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Navigate, Route } from '../navigation';
import { MAX_WIDTH, ff, font, makeStyles, radius, shadow, space, useNarrow, useTheme } from '../theme';
import type { IconName } from './ui';

export const TABBAR_HEIGHT = 64;

type Tab = { key: 'library' | 'import' | 'vocab' | 'settings'; label: string; icon: IconName; iconOn: IconName };
const TABS: Tab[] = [
  { key: 'library', label: 'Dersler', icon: 'library-outline', iconOn: 'library' },
  { key: 'import', label: 'Not ekle', icon: 'add-circle-outline', iconOn: 'add-circle' },
  { key: 'vocab', label: 'Sözlüğüm', icon: 'book-outline', iconOn: 'book' },
  { key: 'settings', label: 'Ayarlar', icon: 'settings-outline', iconOn: 'settings' },
];

/** Hangi sekme seçili görünsün: ders ve sayfa ekranları "Dersler" altında */
const activeTab = (r: Route): Tab['key'] =>
  r.name === 'import' ? 'import' : r.name === 'vocab' ? 'vocab' : r.name === 'settings' ? 'settings' : 'library';

/** Küçük marka işareti (degrade kare + ikon) */
export function Logo({ size = 32 }: { size?: number }) {
  const { c } = useTheme();
  return (
    <LinearGradient
      colors={[c.heroFrom, c.heroTo]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ width: size, height: size, borderRadius: size * 0.3, alignItems: 'center', justifyContent: 'center' }}
    >
      <Ionicons name="book" size={size * 0.55} color="#fff" />
    </LinearGradient>
  );
}

export function NavBar({ route, nav, badge }: { route: Route; nav: Navigate; badge?: number }) {
  const s = useLocal();
  const { c } = useTheme();
  const narrow = useNarrow();
  const insets = useSafeAreaInsets();
  const active = activeTab(route);

  const items = TABS.map((t) => {
    const on = t.key === active;
    return (
      <Pressable
        key={t.key}
        onPress={() => nav({ name: t.key } as Route)}
        accessibilityRole="tab"
        accessibilityState={{ selected: on }}
        accessibilityLabel={t.key === 'vocab' && badge ? `${t.label}, ${badge} kelime öğreniliyor` : t.label}
        style={({ hovered }: any) => [
          narrow ? s.tabNarrow : s.tabWide,
          !narrow && on && { backgroundColor: c.primarySoft },
          !narrow && hovered && !on && { backgroundColor: c.cardAlt },
        ]}
      >
        <View>
          <Ionicons name={on ? t.iconOn : t.icon} size={narrow ? 24 : 20} color={on ? c.primary : c.textMuted} />
          {t.key === 'vocab' && !!badge && (
            <View style={s.dot}>
              <Text style={s.dotText}>{badge > 99 ? '99+' : badge}</Text>
            </View>
          )}
        </View>
        <Text style={[narrow ? s.labelNarrow : s.labelWide, { color: on ? c.primary : c.textMuted }, on && { fontFamily: ff.bold }]}>
          {t.label}
        </Text>
      </Pressable>
    );
  });

  if (narrow) {
    // alttaki hareket çubuğu / ana ekran göstergesi için boşluk
    return (
      <View
        style={[s.barNarrow, { height: TABBAR_HEIGHT + insets.bottom, paddingBottom: insets.bottom }, shadow(c, 3)]}
        accessibilityRole="tablist"
      >
        {items}
      </View>
    );
  }
  return (
    <View style={s.barWide}>
      <View style={s.barWideInner}>
        <Pressable
          onPress={() => nav({ name: 'library' })}
          style={s.brand}
          accessibilityRole="link"
          accessibilityLabel="Ana sayfa: Ders notlarım"
        >
          <Logo />
          <Text style={s.brandText}>Notlarım</Text>
        </Pressable>
        <View style={{ flexDirection: 'row', gap: space.xs }} accessibilityRole="tablist">
          {items}
        </View>
      </View>
    </View>
  );
}

const useLocal = makeStyles((c) => ({
  barNarrow: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: TABBAR_HEIGHT,
    flexDirection: 'row',
    backgroundColor: c.card,
    borderTopWidth: 1,
    borderColor: c.border,
  },
  tabNarrow: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, minHeight: 48 },
  labelNarrow: { fontSize: 11, fontFamily: ff.semibold },
  barWide: { backgroundColor: c.card, borderBottomWidth: 1, borderColor: c.border },
  barWideInner: {
    width: '100%',
    maxWidth: MAX_WIDTH + 280,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.lg,
    height: 64,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  brandText: { fontSize: font.h3 + 1, fontFamily: ff.xbold, color: c.text, letterSpacing: -0.4 },
  tabWide: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md + 2,
    minHeight: 40,
    borderRadius: radius.md,
  },
  labelWide: { fontSize: font.small, fontFamily: ff.semibold },
  dot: {
    position: 'absolute',
    top: -6,
    right: -10,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: radius.pill,
    backgroundColor: c.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: c.card,
  },
  dotText: { color: c.onPrimary, fontSize: 10, fontFamily: ff.bold },
}));
