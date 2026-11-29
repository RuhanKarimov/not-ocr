import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Clipboard from 'expo-clipboard';
import { DOC_TYPE_LABEL, ENGINE_LABEL, docTypeWarning, runOcr } from '../ocr';
import type { DocType, EngineId, EngineOverride, LangCode, OcrSettings } from '../ocr';
import {
  Badge,
  Btn,
  Card,
  Chip,
  Field,
  Header,
  IconBtn,
  ItemRow,
  Row,
  Screen,
  Toggle,
  useStyles,
} from '../components/ui';
import { icon, makeStyles, radius, space, useTheme } from '../theme';
import { useToast } from '../components/Toast';
import { useWordLookup } from '../dictionary/useWordLookup';
import { useLibrary } from '../library/LibraryContext';
import { addBook } from '../library/model';
import type { Navigate } from '../navigation';
import { loadSettings, saveSettings } from '../settings';
import { expandPdf } from '../ocr/pdf';
import {
  DEFAULT_API_URL,
  apiBase,
  getCapabilities,
  resetCapabilities,
  type Capabilities,
} from '../api/client';
import { cleanText } from '../utils/text';
import { TappableText, WordPanel } from '../components/TappableText';

type Status = 'bekliyor' | 'isleniyor' | 'tamam' | 'hata';

interface Item {
  id: string;
  uri: string;
  base64?: string;
  name: string;
  status: Status;
  progress: number;
  stage: string;
  rawText: string;
  text: string;
  edited: boolean;
  confidence?: number;
  error?: string;
  ms?: number;
  /** undefined = genel ayar */
  docType?: DocType;
  engine?: EngineId;
  fallbackReason?: string;
  warning?: string;
  /** PDF metin katmanından geldi (OCR yok) */
  fromPdfText?: boolean;
  /** true: metin kutusunda düzenleme; false/undefined: kelimeye dokunma (okuma) modu */
  editing?: boolean;
}

type NewImage = { uri: string; base64?: string; name: string; text?: string };

const DOC_TYPES: DocType[] = ['auto', 'printed', 'handwritten', 'mixed'];

const IS_WEB = Platform.OS === 'web';

const STATUS_LABEL: Record<Status, string> = {
  bekliyor: 'Sırada',
  isleniyor: 'İşleniyor',
  tamam: 'Tamam',
  hata: 'Hata',
};

let idCounter = 0;
const newId = () => `${Date.now()}_${idCounter++}`;

/** target: kaydedilecek ders/bölüm önseçimi (bölümün "+ Sayfa ekle" butonundan gelir) */
export default function OcrScreen(props: {
  target: { bookId?: string; sectionId?: string };
  nav: Navigate;
  /** ekran görünür mü (gizliyken de açık kalır, kuyruk sürsün diye) */
  active: boolean;
}) {
  const { lib, update: updateLib, savePages } = useLibrary();
  // --- durum: items ref'te tutulur (asenkron kuyruk her zaman güncel listeyi görsün diye) ---
  const itemsRef = useRef<Item[]>([]);
  const [, setTick] = useState(0);
  const rerender = () => setTick((x) => x + 1);
  const items = itemsRef.current;

  const updateItems = (fn: (prev: Item[]) => Item[]) => {
    itemsRef.current = fn(itemsRef.current);
    rerender();
  };
  const patchItem = (id: string, patch: Partial<Item>) =>
    updateItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));

  const [settings, setSettings] = useState<OcrSettings>(loadSettings);

  // Sunucuda hangi bulut özellikleri açık (adres değişince yeniden sorulur)
  const [caps, setCaps] = useState<Capabilities>({ online: true, vision: false, define: false, tts: false });
  useEffect(() => {
    let alive = true;
    resetCapabilities();
    const t = setTimeout(() => {
      getCapabilities(settings.apiUrl).then((c) => alive && setCaps(c));
    }, 400);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [settings.apiUrl]);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [message, setMessage] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const { lookup, lookupWord, closeLookup } = useWordLookup();
  const s = useStyles();
  const os = useLocal();
  const { c } = useTheme();
  const toast = useToast();

  // --- Kaydedilecek ders / bölüm (önseçim: hedef, yoksa ilk ders) ---
  const [saveBookId, setSaveBookId] = useState<string | undefined>(props.target.bookId);
  const [saveSectionId, setSaveSectionId] = useState<string | undefined>(props.target.sectionId);
  const [newBookTitle, setNewBookTitle] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    // bir bölümün "+ Sayfa ekle" butonuyla gelindiyse hedefi ona çevir
    if (props.target.bookId) {
      setSaveBookId(props.target.bookId);
      setSaveSectionId(props.target.sectionId);
    }
  }, [props.target.bookId, props.target.sectionId]);
  const saveBook = lib.books.find((b) => b.id === saveBookId) ?? lib.books[0];
  const saveSection =
    saveBook?.sections.find((s) => s.id === saveSectionId) ?? saveBook?.sections[0];

  const setSetting = <K extends keyof OcrSettings>(key: K, value: OcrSettings[K]) => {
    const next = { ...settingsRef.current, [key]: value };
    settingsRef.current = next;
    setSettings(next);
    saveSettings(next);
    if (key === 'mergeLines') {
      // elle düzenlenmemiş metinleri yeni ayara göre yeniden temizle (OCR tekrar çalışmaz)
      updateItems((prev) =>
        prev.map((it) =>
          it.status === 'tamam' && !it.edited
            ? { ...it, text: cleanText(it.rawText, value as boolean) }
            : it
        )
      );
    }
  };

  // --- OCR kuyruğu: sıradaki görselleri tek tek işler ---
  const processQueue = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      for (;;) {
        const next = itemsRef.current.find((i) => i.status === 'bekliyor');
        if (!next) break;
        const s = settingsRef.current;
        const t0 = Date.now();
        let lastP = -1;
        patchItem(next.id, {
          status: 'isleniyor',
          progress: 0,
          stage: '',
          error: undefined,
          warning: undefined,
          fallbackReason: undefined,
        });
        try {
          const res = await runOcr(
            { uri: next.uri, base64: next.base64 },
            s,
            (p, stage) => {
              if (Math.abs(p - lastP) >= 0.02 || p === 1) {
                lastP = p;
                patchItem(next.id, { progress: p, stage });
              }
            },
            next.docType ?? s.docType
          );
          const raw = res.text ?? '';
          patchItem(next.id, {
            status: 'tamam',
            progress: 1,
            stage: '',
            rawText: raw,
            text: cleanText(raw, settingsRef.current.mergeLines),
            edited: false,
            confidence: res.confidence,
            engine: res.engine,
            fallbackReason: res.fallbackReason,
            warning: res.warning,
            ms: Date.now() - t0,
          });
        } catch (e: any) {
          patchItem(next.id, { status: 'hata', stage: '', error: String(e?.message ?? e) });
        }
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const addImages = (imgs: NewImage[]) => {
    if (!imgs.length) return;
    const newItems: Item[] = imgs.map((img) => {
      const hasText = img.text != null;
      return {
        id: newId(),
        uri: img.uri,
        base64: img.base64,
        name: img.name,
        status: hasText ? 'tamam' : 'bekliyor',
        progress: hasText ? 1 : 0,
        stage: '',
        rawText: img.text ?? '',
        text: hasText ? cleanText(img.text!, settingsRef.current.mergeLines) : '',
        edited: false,
        fromPdfText: hasText,
      };
    });
    updateItems((prev) => [...prev, ...newItems]);
    setMessage('');
    processQueue();
  };

  // --- Web: dosyalar (görsel + PDF) ---
  const addFiles = async (list: FileList | null | undefined) => {
    const files = Array.from(list ?? []);
    const out: NewImage[] = [];
    const errors: string[] = [];
    for (const f of files) {
      if (f.type.startsWith('image/')) {
        out.push({ uri: URL.createObjectURL(f), name: f.name || 'yapıştırılan görsel' });
      } else if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) {
        try {
          setMessage(`${f.name} açılıyor…`);
          const pages = await expandPdf(f);
          out.push(...pages.map((p) => ({ uri: p.uri ?? '', name: p.name, text: p.text })));
        } catch (e: any) {
          errors.push(`PDF açılamadı (${f.name}): ${String(e?.message ?? e)}`);
        }
      }
    }
    addImages(out);
    setMessage(errors.join('\n'));
    return out.length;
  };

  const pickPdf = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/pdf';
    input.multiple = true;
    input.onchange = () => addFiles(input.files);
    input.click();
  };

  // --- Web: Ctrl+V ile yapıştırma ve sürükle-bırak (başka ekrandaysa "Not ekle"ye geçer) ---
  const activeRef = useRef(props.active);
  activeRef.current = props.active;
  const navRef = useRef(props.nav);
  navRef.current = props.nav;
  useEffect(() => {
    if (!IS_WEB) return;
    const take = (files: FileList | null | undefined) => {
      if (!activeRef.current) navRef.current({ name: 'import' });
      addFiles(files);
    };
    const onPaste = (e: ClipboardEvent) => {
      if (e.clipboardData?.files.length) {
        e.preventDefault();
        take(e.clipboardData.files);
      }
    };
    const onDragOver = (e: DragEvent) => e.preventDefault();
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      take(e.dataTransfer?.files);
    };
    window.addEventListener('paste', onPaste);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('paste', onPaste);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('drop', onDrop);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- Görsel seçme ---
  const pickFromLibrary = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        quality: 1,
        base64: !IS_WEB,
      });
      if (res.canceled) return;
      addImages(
        res.assets.map((a, i) => ({
          uri: a.uri,
          base64: a.base64 ?? undefined,
          name: a.fileName ?? `foto_${i + 1}`,
        }))
      );
    } catch (e: any) {
      setMessage('Görsel seçilemedi: ' + String(e?.message ?? e));
    }
  };

  const takePhoto = async () => {
    try {
      if (!IS_WEB) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          setMessage('Kamera izni verilmedi.');
          return;
        }
      }
      const res = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 1,
        base64: !IS_WEB,
      });
      if (res.canceled) return;
      const a = res.assets[0];
      addImages([{ uri: a.uri, base64: a.base64 ?? undefined, name: a.fileName ?? 'kamera' }]);
    } catch (e: any) {
      setMessage('Kamera açılamadı: ' + String(e?.message ?? e));
    }
  };

  // --- Liste işlemleri ---
  const rerun = (id: string) => {
    patchItem(id, { status: 'bekliyor', progress: 0, edited: false, error: undefined });
    processQueue();
  };
  const rerunAll = () => {
    updateItems((prev) =>
      prev.map((it) =>
        it.status === 'isleniyor' || it.fromPdfText
          ? it
          : { ...it, status: 'bekliyor', progress: 0, edited: false, error: undefined }
      )
    );
    processQueue();
  };
  /** Görsele özel belge türü; tamamlanmışsa yeni türle yeniden işler */
  const setItemDocType = (id: string, docType: DocType) => {
    const it = itemsRef.current.find((x) => x.id === id);
    if (!it || it.status === 'isleniyor') return;
    patchItem(id, { docType });
    if (it.status !== 'bekliyor') rerun(id);
  };
  const removeItem = (id: string) => {
    const it = itemsRef.current.find((x) => x.id === id);
    if (it && IS_WEB && it.uri.startsWith('blob:')) URL.revokeObjectURL(it.uri);
    updateItems((prev) => prev.filter((x) => x.id !== id));
  };
  const clearAll = () => {
    if (busyRef.current) {
      // işlenmekte olanı bırak, gerisini sil
      updateItems((prev) => prev.filter((x) => x.status === 'isleniyor'));
    } else {
      updateItems(() => []);
    }
  };

  const copy = async (text: string) => {
    if (!text) return;
    await Clipboard.setStringAsync(text);
    toast('Panoya kopyalandı');
  };

  const combinedText = items
    .filter((i) => i.status === 'tamam' && i.text)
    .map((i) => i.text)
    .join('\n\n');

  const downloadTxt = () => {
    if (!IS_WEB || !combinedText) return;
    const blob = new Blob([combinedText], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `notlar_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const doneCount = items.filter((i) => i.status === 'tamam').length;

  // --- Kütüphaneye kaydet: tamamlanan sayfalar listedeki sırayla seçili bölümün sonuna ---
  const saveToLibrary = async () => {
    if (!saveBook || !saveSection || saving) return;
    const done = itemsRef.current.filter((i) => i.status === 'tamam');
    if (!done.length) return;
    setSaving(true);
    try {
      await savePages(
        saveBook.id,
        saveSection.id,
        done.map((i) => ({
          uri: i.uri || undefined,
          text: i.text,
          rawText: i.rawText,
          sourceName: i.name,
          engine: i.fromPdfText ? 'PDF metni' : i.engine ? ENGINE_LABEL[i.engine] : undefined,
          confidence: i.confidence,
        }))
      );
      const savedIds = new Set(done.map((i) => i.id));
      if (lookup && savedIds.has(lookup.itemId)) closeLookup();
      updateItems((prev) => prev.filter((i) => !savedIds.has(i.id)));
      toast(`${done.length} sayfa "${saveSection.title}" bölümüne kaydedildi`);
      props.nav({ name: 'book', bookId: saveBook.id });
    } catch (e: any) {
      setMessage('Kaydedilemedi: ' + String(e?.message ?? e));
    } finally {
      setSaving(false);
    }
  };

  const langLabel = (l: LangCode) => (l === 'eng' ? 'İngilizce' : l === 'tur' ? 'Türkçe' : 'İngilizce + Türkçe');
  const statusTone = { bekliyor: 'muted', isleniyor: 'primary', tamam: 'success', hata: 'danger' } as const;
  const docWarn = docTypeWarning(settings.docType, caps.vision);

  // Kelime anlam kartı: ekranın altında sabit
  const footer = lookup ? (
    <View style={s.sheetWrap}>
      <View style={s.sheet}>
        <WordPanel
          lookup={lookup}
          onClose={closeLookup}
          onRetry={() => {
            const it = itemsRef.current.find((x) => x.id === lookup.itemId);
            if (it) lookupWord(it.id, it.text, lookup.word, lookup.start);
          }}
        />
      </View>
    </View>
  ) : null;

  return (
    <Screen footer={footer}>
      <Header
        back={{ label: 'Dersler', onPress: () => props.nav({ name: 'library' }) }}
        title="Not ekle"
        subtitle="Fotoğraf ya da PDF'i metne çevir, sonra bir dersin bölümüne kaydet."
      />

      {/* Ekleme alanı */}
      <Card tone="primary" style={os.dropZone}>
        <View style={os.dropIcon}>
          <Ionicons name="cloud-upload-outline" size={28} color={c.primary} />
        </View>
        <Text style={s.h3}>Fotoğraf ya da PDF ekle</Text>
        <Text style={[s.muted, { textAlign: 'center' }]}>
          {IS_WEB
            ? 'Buraya sürükleyip bırak, Ctrl+V ile yapıştır ya da aşağıdan seç. Birden fazla dosya seçilebilir.'
            : 'Galeriden seç ya da fotoğraf çek. Birden fazla fotoğraf seçilebilir.'}
        </Text>
        <Row style={{ justifyContent: 'center' }}>
          <Btn variant="primary" icon="images-outline" label="Fotoğraf seç" onPress={pickFromLibrary} />
          <Btn icon="camera-outline" label="Fotoğraf çek" onPress={takePhoto} />
          {IS_WEB && <Btn icon="document-outline" label="PDF seç" onPress={pickPdf} />}
        </Row>
      </Card>

      {!!message && (
        <Row wrap={false} style={{ alignItems: 'flex-start' }}>
          <Ionicons name="information-circle-outline" size={icon.md} color={c.primary} />
          <Text style={[s.muted, { flex: 1 }]}>{message}</Text>
        </Row>
      )}

      {/* Ayarlar (kapalı başlar, özet görünür) */}
      <Card style={{ padding: 0, gap: 0 }}>
        <Pressable
          onPress={() => setShowSettings((x) => !x)}
          accessibilityRole="button"
          accessibilityState={{ expanded: showSettings }}
          style={os.settingsHead}
        >
          <Ionicons name="options-outline" size={icon.md} color={c.textMuted} />
          <View style={{ flex: 1 }}>
            <Text style={s.label}>Okuma ayarları</Text>
            <Text style={s.caption} numberOfLines={1}>
              {DOC_TYPE_LABEL[settings.docType]} · {langLabel(settings.lang)}
              {settings.mergeLines ? ' · satırlar birleşik' : ''}
            </Text>
          </View>
          <Badge
            label={!caps.online ? 'Sunucu yok' : caps.define ? 'Sunucu bağlı' : 'Sunucu: anahtar yok'}
            tone={!caps.online ? 'danger' : caps.define ? 'success' : 'warning'}
          />
          <Ionicons name={showSettings ? 'chevron-up' : 'chevron-down'} size={icon.md} color={c.textMuted} />
        </Pressable>

        {showSettings && (
          <View style={os.settingsBody}>
            <View style={{ gap: space.sm }}>
              <Text style={s.label}>Belge türü</Text>
              <Row>
                {DOC_TYPES.map((d) => (
                  <Chip key={d} label={DOC_TYPE_LABEL[d]} active={settings.docType === d} onPress={() => setSetting('docType', d)} />
                ))}
              </Row>
              <Text style={s.caption}>
                Basılı → Tesseract · El yazısı/Karışık → Google Vision · Otomatik → önce Tesseract, güven düşükse Google
                Vision. Her görselde ayrıca değiştirilebilir.
              </Text>
              {!!docWarn && <Text style={s.warn}>{docWarn}</Text>}
              {settings.docType === 'auto' && (
                <Row wrap={false}>
                  <Text style={[s.body, { flex: 1 }]}>Google Vision'a geçiş eşiği (Tesseract güveni %)</Text>
                  <Field
                    style={{ width: 64, flex: 0 }}
                    keyboardType="numeric"
                    value={String(settings.autoThreshold)}
                    accessibilityLabel="Geçiş eşiği yüzde"
                    onChangeText={(v) => {
                      const n = parseInt(v.replace(/\D/g, ''), 10);
                      setSetting('autoThreshold', isNaN(n) ? 0 : Math.min(100, n));
                    }}
                  />
                </Row>
              )}
            </View>

            <View style={{ gap: space.sm }}>
              <Text style={s.label}>Metnin dili</Text>
              <Row>
                {(['eng', 'tur', 'eng+tur'] as LangCode[]).map((l) => (
                  <Chip key={l} label={langLabel(l)} active={settings.lang === l} onPress={() => setSetting('lang', l)} />
                ))}
              </Row>
            </View>

            <View>
              <Toggle
                label="Görüntüyü iyileştir"
                hint="Gri ton, kontrast, ölçekleme (Tesseract). Genelde açık kalmalı."
                value={settings.enhance}
                onChange={(v) => setSetting('enhance', v)}
              />
              <Toggle
                label="Siyah-beyaz yap"
                hint="Gölgeli ya da loş fotoğraflar için (Tesseract)."
                value={settings.binarize}
                onChange={(v) => setSetting('binarize', v)}
              />
              <Toggle
                label="Satırları birleştir"
                hint="Metni paragraf hâline getirir, bölünmüş kelimeleri yapıştırır."
                value={settings.mergeLines}
                onChange={(v) => setSetting('mergeLines', v)}
              />
            </View>

            <Text style={caps.online ? s.caption : s.warn}>
              {caps.online
                ? `Sunucu bağlı · Google Vision ${caps.vision ? 'açık' : 'kapalı (anahtar yok)'} · Kelime anlamı ${caps.define ? 'açık' : 'kapalı (anahtar yok)'}`
                : `Sunucuya ulaşılamıyor (${apiBase(settings.apiUrl)}). Sadece Tesseract çalışır, kelime anlamı kapalı.`}
            </Text>

            <Pressable
              onPress={() => setShowAdvanced((x) => !x)}
              accessibilityRole="button"
              accessibilityState={{ expanded: showAdvanced }}
              style={os.advancedToggle}
            >
              <Ionicons name={showAdvanced ? 'chevron-down' : 'chevron-forward'} size={icon.sm} color={c.primary} />
              <Text style={s.link}>Gelişmiş</Text>
            </Pressable>
            {showAdvanced && (
              <View style={{ gap: space.sm }}>
                <Text style={s.caption}>Motor seçimi (belge türü yönlendirmesini ezer)</Text>
                <Row>
                  {(['route', 'local', 'cloud'] as EngineOverride[]).map((o) => (
                    <Chip
                      key={o}
                      small
                      label={o === 'route' ? 'Belge türüne göre' : `Hep ${ENGINE_LABEL[o]}`}
                      active={settings.engineOverride === o}
                      onPress={() => setSetting('engineOverride', o)}
                    />
                  ))}
                </Row>
                <Field
                  label="Sunucu adresi"
                  value={settings.apiUrl}
                  onChangeText={(v) => setSetting('apiUrl', v)}
                  placeholder={DEFAULT_API_URL}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>
            )}
          </View>
        )}
      </Card>

      {/* Kuyruk özeti */}
      {items.length > 0 && (
        <ItemRow
          main={
            <Row>
              {busy && <ActivityIndicator size="small" color={c.primary} />}
              <Text style={s.label}>
                {items.length} dosya · {doneCount} hazır{busy ? ' · işleniyor…' : ''}
              </Text>
            </Row>
          }
          actions={
            <Row>
              <Btn small icon="refresh" label="Tümünü yeniden işle" onPress={rerunAll} />
              <Btn small variant="danger" icon="trash-outline" label="Temizle" onPress={clearAll} />
            </Row>
          }
        />
      )}

      {/* Sonuçlar */}
      {items.map((it) => (
        <Card key={it.id}>
          <Row wrap={false} style={{ alignItems: 'flex-start' }}>
            {it.uri ? (
              <Image source={{ uri: it.uri }} style={os.thumb} resizeMode="cover" accessibilityLabel={it.name} />
            ) : (
              <View style={[os.thumb, os.thumbEmpty]}>
                <Ionicons name="document-text-outline" size={28} color={c.textMuted} />
              </View>
            )}
            <View style={{ flex: 1, gap: space.xs }}>
              <Text style={s.label} numberOfLines={1}>
                {it.name}
              </Text>
              <Row>
                <Badge label={STATUS_LABEL[it.status]} tone={statusTone[it.status]} />
                {it.status === 'tamam' && (
                  <Text style={s.caption}>
                    {it.fromPdfText ? 'PDF metni' : it.engine ? ENGINE_LABEL[it.engine] : ''}
                    {it.confidence != null ? ` · güven %${Math.round(it.confidence)}` : ''}
                    {it.ms != null ? ` · ${(it.ms / 1000).toFixed(1)} sn` : ''}
                    {it.edited ? ' · düzenlendi' : ''}
                  </Text>
                )}
              </Row>
            </View>
            <View style={os.itemActions}>
              {it.status === 'tamam' && !!it.text && (
                <IconBtn
                  icon={it.editing ? 'reader-outline' : 'create-outline'}
                  label={it.editing ? 'Okuma moduna geç' : 'Metni düzenle'}
                  onPress={() => {
                    if (lookup?.itemId === it.id) closeLookup();
                    patchItem(it.id, { editing: !it.editing });
                  }}
                />
              )}
              {it.status === 'tamam' && <IconBtn icon="copy-outline" label="Metni kopyala" onPress={() => copy(it.text)} />}
              {it.status !== 'isleniyor' && !it.fromPdfText && (
                <IconBtn icon="refresh" label="Yeniden işle" onPress={() => rerun(it.id)} />
              )}
              {it.status !== 'isleniyor' && (
                <IconBtn icon="trash-outline" tone="danger" label="Listeden kaldır" onPress={() => removeItem(it.id)} />
              )}
            </View>
          </Row>

          {/* Tam genişlik: ilerleme, belge türü, uyarılar */}
          {it.status === 'isleniyor' && (
            <View style={{ gap: 2 }}>
              <View style={os.progressTrack}>
                <View style={[os.progressFill, { width: `${Math.round(it.progress * 100)}%` }]} />
              </View>
              <Text style={s.caption}>
                {it.stage || 'Başlıyor'} · %{Math.round(it.progress * 100)}
              </Text>
            </View>
          )}
          {!it.fromPdfText && (
            <Row>
              <Text style={s.caption}>Belge türü:</Text>
              {DOC_TYPES.map((d) => (
                <Chip
                  key={d}
                  small
                  label={DOC_TYPE_LABEL[d]}
                  active={(it.docType ?? settings.docType) === d}
                  onPress={() => setItemDocType(it.id, d)}
                />
              ))}
            </Row>
          )}
          {it.status === 'tamam' && !!it.fallbackReason && (
            <Text style={s.caption}>Google Vision'a geçildi: {it.fallbackReason}</Text>
          )}
          {it.status === 'tamam' && !!it.warning && <Text style={s.warn}>{it.warning}</Text>}
          {it.status === 'hata' && <Text style={s.error}>{it.error}</Text>}

          {it.status === 'tamam' &&
            (it.text ? (
              it.editing ? (
                <TextInput
                  style={s.textArea}
                  multiline
                  value={it.text}
                  onChangeText={(v) => patchItem(it.id, { text: v, edited: true })}
                  accessibilityLabel={`${it.name} metni`}
                />
              ) : (
                <View style={os.readBox}>
                  <TappableText
                    text={it.text}
                    selectedStart={lookup?.itemId === it.id ? lookup.start : undefined}
                    onWord={(w, start) => lookupWord(it.id, it.text, w, start)}
                  />
                </View>
              )
            ) : (
              <Text style={s.caption}>Metin bulunamadı.</Text>
            ))}
        </Card>
      ))}

      {/* Derse kaydet */}
      {doneCount > 0 && (
        <Card tone="primary">
          <Row>
            <Ionicons name="library-outline" size={icon.lg} color={c.primary} />
            <Text style={s.h3}>Derse kaydet</Text>
          </Row>
          {lib.books.length === 0 ? (
            <>
              <Text style={s.muted}>Henüz ders yok, önce bir ders oluştur:</Text>
              <Row wrap={false}>
                <Field
                  style={{ flex: 1 }}
                  value={newBookTitle}
                  onChangeText={setNewBookTitle}
                  placeholder="ör. Biyoloji 101"
                  accessibilityLabel="Yeni ders adı"
                />
                <Btn
                  icon="add"
                  label="Ders"
                  onPress={() => {
                    if (!newBookTitle.trim()) return;
                    updateLib((l) => {
                      const [next, id] = addBook(l, newBookTitle);
                      setSaveBookId(id);
                      return next;
                    });
                    setNewBookTitle('');
                  }}
                />
              </Row>
            </>
          ) : (
            <>
              <Text style={s.label}>Ders</Text>
              <Row>
                {lib.books.map((b) => (
                  <Chip
                    key={b.id}
                    small
                    icon="book-outline"
                    label={b.title}
                    active={b.id === saveBook?.id}
                    onPress={() => {
                      setSaveBookId(b.id);
                      setSaveSectionId(undefined);
                    }}
                  />
                ))}
              </Row>
              <Text style={s.label}>Bölüm</Text>
              <Row>
                {saveBook?.sections.map((sec, i) => (
                  <Chip
                    key={sec.id}
                    small
                    label={`${i + 1}. ${sec.title}`}
                    active={sec.id === saveSection?.id}
                    onPress={() => setSaveSectionId(sec.id)}
                  />
                ))}
              </Row>
              <Text style={s.caption}>Yeni bölümü dersin içindekiler ekranından ekleyebilirsin.</Text>
              <Btn
                variant="primary"
                icon="save-outline"
                disabled={saving || busy}
                label={saving ? 'Kaydediliyor…' : `${doneCount} sayfayı "${saveSection?.title}" bölümüne kaydet`}
                onPress={saveToLibrary}
              />
              {busy && <Text style={s.caption}>Tüm dosyalar bitince kaydedebilirsin.</Text>}
            </>
          )}
        </Card>
      )}

      {/* Tüm metin (kopyala / indir) */}
      {doneCount > 0 && !!combinedText && (
        <Card>
          <ItemRow
            main={<Text style={s.label}>Tüm metin ({doneCount} dosya)</Text>}
            actions={
              <Row>
                <Btn small icon="copy-outline" label="Kopyala" onPress={() => copy(combinedText)} />
                {IS_WEB && <Btn small icon="download-outline" label=".txt indir" onPress={downloadTxt} />}
              </Row>
            }
          />
          {doneCount > 1 && (
            <TextInput
              style={[s.textArea, { minHeight: 160 }]}
              multiline
              value={combinedText}
              editable={false}
              accessibilityLabel="Tüm metin"
            />
          )}
        </Card>
      )}
      {/* alttaki sabit anlam kartı içeriği örtmesin */}
      {lookup && <View style={{ height: 240 }} />}
    </Screen>
  );
}

const useLocal = makeStyles((c) => ({
  dropZone: {
    alignItems: 'center',
    paddingVertical: space.xl,
    borderStyle: 'dashed',
    backgroundColor: c.primarySoft,
  },
  dropIcon: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    backgroundColor: c.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsHead: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, minHeight: 56 },
  settingsBody: { padding: space.lg, paddingTop: 0, gap: space.lg },
  advancedToggle: { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: 32, alignSelf: 'flex-start' },
  thumb: { width: 56, height: 72, borderRadius: radius.sm, backgroundColor: c.cardAlt },
  thumbEmpty: { alignItems: 'center', justifyContent: 'center' },
  itemActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', maxWidth: 2 * 44 },
  progressTrack: { height: 6, borderRadius: radius.pill, backgroundColor: c.cardAlt, overflow: 'hidden' },
  progressFill: { height: 6, borderRadius: radius.pill, backgroundColor: c.primary },
  readBox: {
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: radius.sm,
    padding: space.md,
    backgroundColor: c.bg,
  },
}));
