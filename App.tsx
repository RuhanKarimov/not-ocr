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
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Platform, View } from 'react-native';
import Animated, { FadeIn, FadeInLeft, FadeInRight, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { DialogProvider } from './src/components/Dialog';
import { KeyboardRoot } from './src/components/keyboard';
import { NavBar, TABBAR_HEIGHT } from './src/components/NavBar';
import { ToastProvider, useToast } from './src/components/Toast';
import { LibraryProvider, useLibrary } from './src/library/LibraryContext';
import { isNotesBook, locatePage } from './src/library/model';
import type { Route } from './src/navigation';
import BookScreen from './src/screens/BookScreen';
import NotesBookScreen from './src/screens/NotesBookScreen';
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
    <KeyboardRoot>
      <SafeAreaProvider>
        <AppearanceProvider>
          <Root />
        </AppearanceProvider>
      </SafeAreaProvider>
    </KeyboardRoot>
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
  const { lib } = useLibrary();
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

  // Mobil: ekran geçmişi (Android geri tuşu için)
  const stack = useRef<Route[]>([route]);
  const same = (a: Route, b: Route) => JSON.stringify(a) === JSON.stringify(b);

  const nav = (r: Route) => {
    if (r.name === 'import') setImportTarget({ bookId: r.bookId, sectionId: r.sectionId });
    if (!IS_WEB) {
      const st = stack.current;
      const top = st[st.length - 1];
      const at = st.findIndex((x) => same(x, r));
      if (at >= 0) st.length = at + 1; // zaten geçmişte olan ekrana dönülüyor (ör. alt sekme)
      else if (top.name === 'page' && r.name === 'page') st[st.length - 1] = r; // sayfa çevirme: geri → içindekiler
      else st.push(r);
    }
    if (IS_WEB) {
      // aynı ekrana tekrar gidiliyorsa geçmişi şişirme
      const same = JSON.stringify(window.history.state?.route) === JSON.stringify(r);
      if (same) window.history.replaceState({ route: r }, '');
      else window.history.pushState({ route: r }, '');
    }
    setRoute(r);
  };

  /** Geri: bir önceki ekran; geçmiş boşsa ana ekran; ana ekrandaysa false (çıkış) */
  const back = (): boolean => {
    const st = stack.current;
    if (st.length > 1) {
      st.pop();
    } else if (st[0].name !== 'library') {
      // geçmiş yoksa üst ekrana çık: sayfa → ders, diğerleri → ana ekran
      const cur = st[0];
      const bookId = cur.name === 'page' ? locatePage(lib, cur.pageId)?.book.id : undefined;
      st[0] = bookId ? { name: 'book', bookId } : { name: 'library' };
    } else return false;
    const r = st[st.length - 1];
    if (r.name === 'import') setImportTarget({ bookId: r.bookId, sectionId: r.sectionId });
    setRoute(r);
    return true;
  };

  // Geçiş yönü: derinleşirken (ders → sayfa) içerik sağdan, geri dönerken soldan hafifçe kayarak gelir;
  // aynı düzeydeki sekmeler arasında sadece belirir. "Hareketi azalt" açıksa Reanimated animasyonu atlar.
  const depth = (r: Route) => (r.name === 'page' ? 2 : r.name === 'book' ? 1 : 0);
  const prevRoute = useRef(route);
  const dir = useRef<'fwd' | 'back' | 'fade'>('fade');
  if (prevRoute.current !== route) {
    const a = depth(prevRoute.current);
    const b = depth(route);
    dir.current = b > a ? 'fwd' : b < a ? 'back' : 'fade';
    prevRoute.current = route;
  }
  const entering =
    dir.current === 'fwd' ? FadeInRight.duration(240) : dir.current === 'back' ? FadeInLeft.duration(240) : FadeIn.duration(200);
  // sayfa çevirme okuma ekranının içinde canlandırılır (ekran yeniden kurulmaz)
  const screenKey = route.name === 'page' ? 'page' : JSON.stringify(route);

  // "Not ekle" hep açık kalır (kuyruk sürsün); görünür olunca belirerek gelir
  const importOn = route.name === 'import';
  const importV = useSharedValue(importOn ? 1 : 0);
  useEffect(() => {
    importV.value = importOn ? 0 : 1;
    if (importOn) importV.value = withTiming(1, { duration: 200 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [importOn]);
  const importStyle = useAnimatedStyle(() => ({
    opacity: importV.value,
    transform: [{ translateY: (1 - importV.value) * 8 }],
  }));

  let screen: React.ReactNode = null;
  switch (route.name) {
    case 'book':
      // fotoğraf notları derslerinin kendi ekranı var
      screen = isNotesBook(lib.books.find((b) => b.id === route.bookId)) ? (
        <NotesBookScreen key={route.bookId} bookId={route.bookId} nav={nav} />
      ) : (
        <BookScreen key={route.bookId} bookId={route.bookId} nav={nav} />
      );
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
        {!IS_WEB && <BackButton onBack={back} />}
        {showNav && !narrow && <NavBar route={route} nav={nav} badge={learning} />}
        <View style={{ flex: 1, paddingBottom: bottomPad }}>
          {!!screen && (
            <Animated.View key={screenKey} entering={entering} style={{ flex: 1 }}>
              {screen}
            </Animated.View>
          )}
          <Animated.View style={[{ flex: 1, display: importOn ? 'flex' : 'none' }, importStyle]}>
            <OcrScreen target={importTarget} nav={nav} active={importOn} />
          </Animated.View>
        </View>
        {showNav && narrow && <NavBar route={route} nav={nav} badge={learning} />}
      </View>
    </ToastProvider>
  );
}

/** Android geri tuşu: önceki ekran; ana ekranda iki kez basınca çıkış */
function BackButton({ onBack }: { onBack: () => boolean }) {
  const toast = useToast();
  const ref = useRef(onBack);
  ref.current = onBack;
  const lastPress = useRef(0);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (ref.current()) return true;
      const now = Date.now();
      if (now - lastPress.current < 2000) return false; // varsayılan: uygulamayı kapat
      lastPress.current = now;
      toast('Çıkmak için tekrar geri bas', 'info');
      return true;
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
