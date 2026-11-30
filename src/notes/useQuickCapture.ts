// Derste hızlı kayıt: kamera (seri çekim) ya da galeri → hedef dersin "bugün" bölümü.
// Her fotoğraf çekilir çekilmez kaydedilir (uygulama kapansa da kaybolmaz).
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Platform } from 'react-native';
import { useToast } from '../components/Toast';
import { useLibrary } from '../library/LibraryContext';
import { ensureDaySection } from '../library/model';
import { discardPickerFile } from '../ocr/queueStore';

const time = () => new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });

export function useQuickCapture() {
  const { lib, update, savePages } = useLibrary();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const save = async (bookId: string, uris: string[]) => {
    let sectionId = '';
    update((l) => {
      const [next, id] = ensureDaySection(l, bookId);
      sectionId = id;
      return next;
    });
    await savePages(
      bookId,
      sectionId,
      uris.map((uri) => ({ uri, text: '', rawText: '', sourceName: `Fotoğraf · ${time()}` }))
    );
    uris.forEach(discardPickerFile); // kütüphaneye kopyalandı
  };

  /** Kamera: her çekimden sonra kamera yeniden açılır; vazgeçince biter. Kaç foto kaydedildiğini döndürür. */
  const camera = async (bookId: string) => {
    const title = lib.books.find((b) => b.id === bookId)?.title ?? '';
    try {
      if (Platform.OS !== 'web') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) return toast('Kamera izni verilmedi', 'error');
      }
      setBusy(true);
      let n = 0;
      for (;;) {
        const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.9 });
        if (res.canceled || !res.assets[0]) break;
        await save(bookId, [res.assets[0].uri]);
        n++;
        toast(`${n}. fotoğraf kaydedildi · ${title}`);
        if (Platform.OS === 'web') break; // web'de seri çekim yok
      }
    } catch (e: any) {
      toast('Kamera açılamadı: ' + String(e?.message ?? e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const gallery = async (bookId: string) => {
    const title = lib.books.find((b) => b.id === bookId)?.title ?? '';
    try {
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, quality: 0.9 });
      if (res.canceled || !res.assets.length) return;
      setBusy(true);
      await save(bookId, res.assets.map((a) => a.uri));
      toast(`${res.assets.length} fotoğraf kaydedildi · ${title}`);
    } catch (e: any) {
      toast('Fotoğraf eklenemedi: ' + String(e?.message ?? e), 'error');
    } finally {
      setBusy(false);
    }
  };

  return { camera, gallery, busy };
}
