// Tasarım değişkenleri: renk (açık/koyu + vurgu rengi + okuma zemini), boşluk, köşe, yazı, gölge, hareket.
// Bileşenlerde ham hex / ham süre yazma, buradan al.
// Yön: "Soft UI Evolution" (ui-ux-pro-max): yumuşak katmanlı gölgeler, yuvarlak köşeler,
// ölçülü kontrast; okuma için Literata, arayüz için Plus Jakarta Sans.
// Görünüm (tema, vurgu rengi, okuma zemini) kullanıcı tercihi: AppearanceProvider + Ayarlar ekranı.
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, StyleSheet, useColorScheme, useWindowDimensions } from 'react-native';
import { loadJSON, saveJSON } from './utils/storage';

export interface Colors {
  bg: string;
  card: string;
  cardAlt: string;
  text: string;
  textMuted: string;
  border: string;
  primary: string;
  onPrimary: string;
  primarySoft: string;
  /** degrade başlık alanı (başlangıç → bitiş) */
  heroFrom: string;
  heroTo: string;
  onHero: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  /** seçili kelime vurgusu */
  highlight: string;
  /** sözlükteki "öğreniyorum" kelimelerin alt çizgisi */
  learning: string;
  /** okuma sayfası zemini (kâğıt) ve yazısı */
  paper: string;
  paperText: string;
  /** gölge rengi (rgba taban) */
  shadow: string;
}

// --- Görünüm tercihleri ---
export type ThemeMode = 'system' | 'light' | 'dark';
export type Accent = 'indigo' | 'ocean' | 'mint' | 'rose';
export type Paper = 'white' | 'sepia' | 'gray';
export interface Appearance {
  mode: ThemeMode;
  accent: Accent;
  paper: Paper;
}
export const DEFAULT_APPEARANCE: Appearance = { mode: 'system', accent: 'indigo', paper: 'white' };

export const ACCENT_LABEL: Record<Accent, string> = {
  indigo: 'Çivit',
  ocean: 'Okyanus',
  mint: 'Nane',
  rose: 'Gül',
};
export const PAPER_LABEL: Record<Paper, string> = { white: 'Beyaz', sepia: 'Sepya', gray: 'Gri' };

// Vurgu renkleri: açık modda 700 tonları (beyaz yazıyla ≥4.5:1), koyu modda açık tonlar (koyu zeminde ≥4.5:1)
const ACCENTS: Record<Accent, { light: Partial<Colors>; dark: Partial<Colors> }> = {
  indigo: {
    light: { primary: '#4F46E5', primarySoft: '#ECEEFF', heroFrom: '#4F46E5', heroTo: '#7C3AED', bg: '#F4F5FB', cardAlt: '#F0F2FA', border: '#E3E6F2', shadow: '22, 24, 64' },
    dark: { primary: '#8E96FB', primarySoft: '#262A58', heroFrom: '#3730A3', heroTo: '#6D28D9' },
  },
  ocean: {
    light: { primary: '#0E7490', primarySoft: '#E2F3F8', heroFrom: '#0369A1', heroTo: '#0E7490', bg: '#F3F8FA', cardAlt: '#EBF4F7', border: '#DCE9EE', shadow: '12, 54, 72' },
    dark: { primary: '#67C6DC', primarySoft: '#123643', heroFrom: '#075985', heroTo: '#155E75' },
  },
  mint: {
    light: { primary: '#0F766E', primarySoft: '#E0F5F0', heroFrom: '#0F766E', heroTo: '#15803D', bg: '#F3F8F6', cardAlt: '#EAF4F0', border: '#DAEAE3', shadow: '14, 60, 48' },
    dark: { primary: '#5FD3BC', primarySoft: '#12352F', heroFrom: '#115E59', heroTo: '#166534' },
  },
  rose: {
    light: { primary: '#BE185D', primarySoft: '#FCE8F1', heroFrom: '#BE185D', heroTo: '#7C3AED', bg: '#FAF5F8', cardAlt: '#F6EDF2', border: '#EEDFE7', shadow: '70, 20, 48' },
    dark: { primary: '#F47CB5', primarySoft: '#3B1628', heroFrom: '#9D174D', heroTo: '#6D28D9' },
  },
};

const PAPERS: Record<Paper, { light: [string, string]; dark: [string, string] }> = {
  white: { light: ['#FFFFFF', '#1B1A3A'], dark: ['#1C1E35', '#ECEDFF'] },
  sepia: { light: ['#FBF3E3', '#3F3222'], dark: ['#2A2318', '#EADBC2'] },
  gray: { light: ['#F2F3F5', '#23252B'], dark: ['#1E2024', '#E4E6EB'] },
};

const baseLight: Colors = {
  bg: '#F4F5FB',
  card: '#FFFFFF',
  cardAlt: '#F0F2FA',
  text: '#1B1A3A',
  textMuted: '#4B5068',
  border: '#E3E6F2',
  primary: '#4F46E5',
  onPrimary: '#FFFFFF',
  primarySoft: '#ECEEFF',
  heroFrom: '#4F46E5',
  heroTo: '#7C3AED',
  onHero: '#FFFFFF',
  success: '#15803D',
  successSoft: '#DCFCE7',
  warning: '#B45309',
  warningSoft: '#FEF3C7',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
  highlight: '#FDE68A',
  learning: '#4F46E5',
  paper: '#FFFFFF',
  paperText: '#1B1A3A',
  shadow: '22, 24, 64',
};

const baseDark: Colors = {
  bg: '#0E0F1F',
  card: '#181A30',
  cardAlt: '#21243F',
  text: '#ECEDFF',
  textMuted: '#A9ADCB',
  border: '#2C2F50',
  primary: '#8E96FB',
  onPrimary: '#0E0F1F',
  primarySoft: '#262A58',
  heroFrom: '#3730A3',
  heroTo: '#6D28D9',
  onHero: '#FFFFFF',
  success: '#4ADE80',
  successSoft: '#14361F',
  warning: '#FBBF24',
  warningSoft: '#3A2D0B',
  danger: '#F87171',
  dangerSoft: '#3D1717',
  highlight: '#6B5310',
  learning: '#A5B4FC',
  paper: '#1C1E35',
  paperText: '#ECEDFF',
  shadow: '0, 0, 0',
};

// Aynı seçim hep aynı nesneyi döndürsün (makeStyles önbelleği nesne kimliğine bakar)
const paletteCache = new Map<string, Colors>();
export function buildPalette(dark: boolean, accent: Accent, paper: Paper): Colors {
  const key = `${dark}-${accent}-${paper}`;
  const hit = paletteCache.get(key);
  if (hit) return hit;
  const a = ACCENTS[accent][dark ? 'dark' : 'light'];
  const [p, pt] = PAPERS[paper][dark ? 'dark' : 'light'];
  const c: Colors = { ...(dark ? baseDark : baseLight), ...a, learning: a.primary!, paper: p, paperText: pt };
  paletteCache.set(key, c);
  return c;
}

/** Ayarlar ekranındaki renk örnekleri için */
export const accentSwatch = (accent: Accent, dark: boolean) => ACCENTS[accent][dark ? 'dark' : 'light'];
export const paperSwatch = (paper: Paper, dark: boolean) => PAPERS[paper][dark ? 'dark' : 'light'];

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 10, md: 14, lg: 20, pill: 999 } as const;
export const font = {
  caption: 12,
  small: 14,
  body: 16,
  /** okuma metni (kullanıcı A−/A+ ile değiştirebilir) */
  reading: 18,
  h3: 17,
  h2: 22,
  h1: 28,
  display: 32,
} as const;
export const icon = { sm: 16, md: 20, lg: 24 } as const;
/** en küçük dokunma alanı (iOS 44pt / Android 48dp arası) */
export const TOUCH = 44;
/** içerik genişliği: okuma satırı çok uzamasın */
export const MAX_WIDTH = 760;
/** ana ekranda ızgara için daha geniş alan */
export const WIDE_WIDTH = 1040;

/**
 * Yazı aileleri. Özel yazı tiplerinde kalınlık ayrı dosyadır: fontWeight yerine bunları kullan
 * (ikisi birlikte verilirse tarayıcı sahte kalın üretebilir).
 */
export const ff = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  xbold: 'PlusJakartaSans_800ExtraBold',
  read: 'Literata_400Regular',
  readItalic: 'Literata_400Regular_Italic',
  readSemi: 'Literata_600SemiBold',
} as const;
/** geriye uyumluluk: okuma yazısı */
export const readingFont = ff.read;

/** Yumuşak, katmanlı gölgeler (RN 0.76+ boxShadow; web ve mobilde aynı) */
export const shadow = (c: Colors, level: 1 | 2 | 3) => {
  const a = c.shadow;
  const v = {
    1: `0 1px 2px rgba(${a},0.06), 0 2px 6px rgba(${a},0.05)`,
    2: `0 2px 4px rgba(${a},0.06), 0 8px 20px rgba(${a},0.08)`,
    3: `0 6px 12px rgba(${a},0.10), 0 18px 40px rgba(${a},0.16)`,
  }[level];
  return { boxShadow: v };
};

/** Hareket süreleri (ms). Kısa geri bildirim, orta geçiş, giriş biraz daha uzun. */
export const motion = { fast: 120, base: 220, enter: 300 } as const;

/** Sistem "hareketi azalt" ayarı açık mı (web: prefers-reduced-motion) */
export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => alive && setReduced(v))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', setReduced);
    return () => {
      alive = false;
      sub?.remove?.();
    };
  }, []);
  return reduced;
}

/**
 * Ders kapağı rengi: başlıktan sabit bir ton seçer (aynı ders hep aynı renk).
 * Hepsi 700 tonu: üzerindeki beyaz yazı ≥4.5:1 kontrast.
 */
const COVERS_LIGHT = [
  ['#4F46E5', '#7C3AED'],
  ['#0369A1', '#4F46E5'],
  ['#047857', '#0369A1'],
  ['#B45309', '#B91C1C'],
  ['#BE185D', '#7C3AED'],
  ['#0F766E', '#15803D'],
  ['#C2410C', '#BE185D'],
  ['#1D4ED8', '#0E7490'],
] as const;
export function coverColors(key: string): readonly [string, string] {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return COVERS_LIGHT[h % COVERS_LIGHT.length];
}


/** Dar ekran (telefon): satır içi işlem ikonları alt satıra iner ya da "⋯" menüsüne girer */
export function useNarrow() {
  return useWindowDimensions().width < 600;
}


// --- Görünüm bağlamı ---
const APPEARANCE_KEY = 'notocr.appearance';
interface ThemeCtx {
  appearance: Appearance;
  setAppearance: (patch: Partial<Appearance>) => void;
}
const AppearanceContext = createContext<ThemeCtx>({ appearance: DEFAULT_APPEARANCE, setAppearance: () => {} });

export function AppearanceProvider({ children }: { children: React.ReactNode }) {
  const [appearance, setState] = useState<Appearance>(() => loadJSON(APPEARANCE_KEY, DEFAULT_APPEARANCE));
  const setAppearance = (patch: Partial<Appearance>) =>
    setState((prev) => {
      const next = { ...prev, ...patch };
      saveJSON(APPEARANCE_KEY, next);
      return next;
    });
  return React.createElement(AppearanceContext.Provider, { value: { appearance, setAppearance } }, children);
}

export const useAppearance = () => useContext(AppearanceContext);

export function useTheme() {
  const scheme = useColorScheme();
  const { appearance } = useContext(AppearanceContext);
  const isDark = appearance.mode === 'system' ? scheme === 'dark' : appearance.mode === 'dark';
  return { c: buildPalette(isDark, appearance.accent, appearance.paper), isDark };
}

/** Temaya bağlı stiller: const useStyles = makeStyles((c) => ({...})); const s = useStyles(); */
// İmza StyleSheet.create ile aynı: S & Styles bağlamsal tip verir ('row', '700' gibi değerler daralır)
type Styles = Parameters<typeof StyleSheet.create>[0];
export function makeStyles<S extends Styles>(fn: (c: Colors) => S & Styles) {
  const cache = new Map<Colors, Readonly<S>>();
  return function useStyles(): Readonly<S> {
    const { c } = useTheme();
    return useMemo(() => {
      const hit = cache.get(c);
      if (hit) return hit;
      const created = StyleSheet.create(fn(c)) as Readonly<S>;
      cache.set(c, created);
      return created;
    }, [c]);
  };
}
