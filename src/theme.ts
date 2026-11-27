// Tasarım değişkenleri: renk (açık/koyu), boşluk, köşe, yazı. Bileşenlerde ham hex yazma, buradan al.
// Yön: sade / Swiss; çivit (indigo) ana renk, yeşil "öğrendim/başarı" rengi.
import { useMemo } from 'react';
import { Platform, StyleSheet, useColorScheme, useWindowDimensions } from 'react-native';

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
}

const light: Colors = {
  bg: '#F6F7FB',
  card: '#FFFFFF',
  cardAlt: '#F1F3FA',
  text: '#1E1B4B',
  textMuted: '#4B5563',
  border: '#E2E5F0',
  primary: '#4F46E5',
  onPrimary: '#FFFFFF',
  primarySoft: '#EEF2FF',
  success: '#15803D',
  successSoft: '#DCFCE7',
  warning: '#B45309',
  warningSoft: '#FEF3C7',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
  highlight: '#FDE68A',
  learning: '#4F46E5',
};

const dark: Colors = {
  bg: '#0F1022',
  card: '#191B31',
  cardAlt: '#22253F',
  text: '#E8E9FF',
  textMuted: '#A5A9C8',
  border: '#2E3152',
  primary: '#8B93FA',
  onPrimary: '#0F1022',
  primarySoft: '#272A57',
  success: '#4ADE80',
  successSoft: '#14361F',
  warning: '#FBBF24',
  warningSoft: '#3A2D0B',
  danger: '#F87171',
  dangerSoft: '#3D1717',
  highlight: '#6B5310',
  learning: '#A5B4FC',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;
export const font = {
  caption: 12,
  small: 14,
  body: 16,
  /** okuma metni */
  reading: 18,
  h3: 18,
  h2: 22,
  h1: 28,
} as const;
export const icon = { sm: 16, md: 20, lg: 24 } as const;
/** en küçük dokunma alanı (iOS 44pt / Android 48dp arası) */
export const TOUCH = 44;
/** içerik genişliği: okuma satırı çok uzamasın */
export const MAX_WIDTH = 760;

/** Okuma metni için serif yazı (sistem yazıları, ek yükleme yok) */
export const readingFont = Platform.select({
  web: 'Georgia, "Times New Roman", serif',
  ios: 'Georgia',
  default: 'serif',
});

/** Dar ekran (telefon): satır içi işlem ikonları alt satıra iner ya da "⋯" menüsüne girer */
export function useNarrow() {
  return useWindowDimensions().width < 600;
}

export function useTheme() {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  return { c: isDark ? dark : light, isDark };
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
