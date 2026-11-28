import { Literata_400Regular, Literata_400Regular_Italic, Literata_600SemiBold } from '@expo-google-fonts/literata';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { Ionicons } from '@expo/vector-icons';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { DialogProvider } from './src/components/Dialog';
import { NavBar, TABBAR_HEIGHT } from './src/components/NavBar';
import { ToastProvider } from './src/components/Toast';
import { LibraryProvider } from './src/library/LibraryContext';
import type { Route } from './src/navigation';
import BookScreen from './src/screens/BookScreen';
import LibraryScreen from './src/screens/LibraryScreen';
import OcrScreen from './src/screens/OcrScreen';
import PageScreen from './src/screens/PageScreen';
import VocabScreen from './src/screens/VocabScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import { AppearanceProvider, useNarrow, useTheme } from './src/theme';
import { VocabProvider, useVocab } from './src/vocab/VocabContext';

const IS_WEB = Platform.OS === 'web';

export default function App() {
  return (
    <SafeAreaProvider>
      <AppearanceProvider>
        <Root />
      </AppearanceProvider>
    </SafeAreaProvider>
  );
}

function Root() {
  const [fontsLoaded, fontError] = useFonts({
    // ikon yazı tipi de baştan yüklensin (ikonlar geç belirmesin)
    ...Ionicons.font,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
    Literata_400Regular,
    Literata_400Regular_Italic,
    Literata_600SemiBold,
  });
  const { c, isDark } = useTheme();

  // yazı tipleri yüklenene kadar boş zemin (yüklenemezse sistem yazısıyla devam)
  if (!fontsLoaded && !fontError) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={c.primary} />
      </View>
    );
  }
  return (
    <LibraryProvider>
      <VocabProvider>
        <DialogProvider>
          <WebGlobalStyles />
          <Shell />
          <StatusBar style={isDark ? 'light' : 'dark'} />
        </DialogProvider>
      </VocabProvider>
    </LibraryProvider>
  );
}

/**
 * Web genel stilleri: klavye odağında vurgu renginde halka (fareyle tıklamada görünmez),
 * dokunmada 300 ms gecikme olmasın.
 */
function WebGlobalStyles() {
  const { c } = useTheme();
  useEffect(() => {
    if (!IS_WEB) return;
    let el = document.getElementById('notocr-global') as HTMLStyleElement | null;
    if (!el) {
      el = document.createElement('style');
      el.id = 'notocr-global';
      document.head.appendChild(el);
    }
    el.textContent = `
      :focus { outline: none; }
      :focus-visible { outline: 2.5px solid ${c.primary} !important; outline-offset: 2px; border-radius: 10px; }
      html, body { background: ${c.bg}; touch-action: manipulation; }
      ::selection { background: ${c.primarySoft}; }
    `;
  }, [c]);
  return null;
}

function Shell() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const narrow = useNarrow();
  const { vocab } = useVocab();
  const learning = Object.values(vocab.entries).filter((e) => e.status === 'learning').length;
  const [route, setRoute] = useState<Route>(() => (IS_WEB && window.history.state?.route) || { name: 'library' });
  // "Not ekle" ekranının son hedefi; ekran gizlense de açık kalır (OCR kuyruğu kaybolmasın)
  const [importTarget, setImportTarget] = useState<{ bookId?: string; sectionId?: string }>({});

  // Web: tarayıcının geri/ileri tuşları ekranlar arasında çalışsın
  useEffect(() => {
    if (!IS_WEB) return;
    if (!window.history.state?.route) window.history.replaceState({ route }, '');
    const onPop = (e: PopStateEvent) => {
      const r: Route | undefined = e.state?.route;
      if (r) {
        if (r.name === 'import') setImportTarget({ bookId: r.bookId, sectionId: r.sectionId });
        setRoute(r);
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const nav = (r: Route) => {
    if (r.name === 'import') setImportTarget({ bookId: r.bookId, sectionId: r.sectionId });
    if (IS_WEB) {
      // aynı ekrana tekrar gidiliyorsa geçmişi şişirme
      const same = JSON.stringify(window.history.state?.route) === JSON.stringify(r);
      if (same) window.history.replaceState({ route: r }, '');
      else window.history.pushState({ route: r }, '');
    }
    setRoute(r);
  };

  let screen: React.ReactNode = null;
  switch (route.name) {
    case 'book':
      screen = <BookScreen key={route.bookId} bookId={route.bookId} nav={nav} />;
      break;
    case 'page':
      screen = <PageScreen pageId={route.pageId} nav={nav} />;
      break;
    case 'vocab':
      screen = <VocabScreen nav={nav} />;
      break;
    case 'settings':
      screen = <SettingsScreen nav={nav} />;
      break;
    case 'library':
      screen = <LibraryScreen nav={nav} />;
  }

  // okuma ekranında gezinme çubuğu gizli (sayfa çubuğu altta)
  const showNav = route.name !== 'page';
  const bottomPad = showNav && narrow ? TABBAR_HEIGHT + insets.bottom : 0;

  return (
    // okuma ekranında bildirim, alttaki sayfa çubuğunun üstünde çıksın
    <ToastProvider bottomOffset={route.name === 'page' ? 100 : bottomPad + 24}>
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        {showNav && !narrow && <NavBar route={route} nav={nav} badge={learning} />}
        <View style={{ flex: 1, paddingBottom: bottomPad }}>
          {screen}
          <View style={{ flex: 1, display: route.name === 'import' ? 'flex' : 'none' }}>
            <OcrScreen target={importTarget} nav={nav} active={route.name === 'import'} />
          </View>
        </View>
        {showNav && narrow && <NavBar route={route} nav={nav} badge={learning} />}
      </View>
    </ToastProvider>
  );
}
