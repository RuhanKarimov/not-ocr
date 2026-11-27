import React, { useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { LibraryProvider } from './src/library/LibraryContext';
import type { Route } from './src/navigation';
import BookScreen from './src/screens/BookScreen';
import LibraryScreen from './src/screens/LibraryScreen';
import OcrScreen from './src/screens/OcrScreen';
import PageScreen from './src/screens/PageScreen';
import VocabScreen from './src/screens/VocabScreen';
import { VocabProvider } from './src/vocab/VocabContext';

export default function App() {
  const [route, setRoute] = useState<Route>({ name: 'library' });

  // "Not ekle" ekranının son hedefi; ekran gizlense de açık kalır (OCR kuyruğu kaybolmasın)
  const [importTarget, setImportTarget] = useState<{ bookId?: string; sectionId?: string }>({});
  const nav = (r: Route) => {
    if (r.name === 'import') setImportTarget({ bookId: r.bookId, sectionId: r.sectionId });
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
    case 'library':
      screen = <LibraryScreen nav={nav} />;
  }

  return (
    <LibraryProvider>
    <VocabProvider>
      {screen}
      <View style={{ flex: 1, display: route.name === 'import' ? 'flex' : 'none' }}>
        <OcrScreen target={importTarget} nav={nav} active={route.name === 'import'} />
      </View>
      <StatusBar style="auto" />
    </VocabProvider>
    </LibraryProvider>
  );
}
