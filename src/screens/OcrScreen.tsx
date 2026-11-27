import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Clipboard from 'expo-clipboard';
import { DEFAULT_SETTINGS, DOC_TYPE_LABEL, ENGINE_LABEL, docTypeWarning, runOcr } from '../ocr';
import type { DocType, EngineId, EngineOverride, LangCode, OcrSettings } from '../ocr';
import { expandPdf } from '../ocr/pdf';
import {
  DEFAULT_API_URL,
  apiBase,
  getCapabilities,
  resetCapabilities,
  type Capabilities,
} from '../api/client';
import { cleanText, sentenceAt } from '../utils/text';
import { defineWord, getCachedDefinition } from '../dictionary/define';
import { TappableText, WordPanel, type Lookup } from '../components/TappableText';
import { loadJSON, saveJSON } from '../utils/storage';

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

const SETTINGS_KEY = 'notocr.settings';
const IS_WEB = Platform.OS === 'web';

const STATUS_LABEL: Record<Status, string> = {
  bekliyor: 'Sırada',
  isleniyor: 'İşleniyor',
  tamam: 'Tamam',
  hata: 'Hata',
};

let idCounter = 0;
const newId = () => `${Date.now()}_${idCounter++}`;

export default function OcrScreen() {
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

  const [settings, setSettings] = useState<OcrSettings>(() => {
    const s: any = loadJSON(SETTINGS_KEY, DEFAULT_SETTINGS);
    // Eski sürümlerde tarayıcıya kaydedilmiş API anahtarlarını sil (artık sunucuda)
    if ('googleApiKey' in s || 'anthropicApiKey' in s || 'engine' in s) {
      delete s.googleApiKey;
      delete s.anthropicApiKey;
      delete s.engine;
      saveJSON(SETTINGS_KEY, s);
    }
    return s;
  });

  // Sunucuda hangi bulut özellikleri açık (adres değişince yeniden sorulur)
  const [caps, setCaps] = useState<Capabilities>({ online: true, vision: false, define: false });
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
  const [lookup, setLookup] = useState<Lookup | null>(null);
  const lookupRef = useRef<Lookup | null>(null);

  // --- Kelimeye dokununca anlam (önbellekte varsa istek atılmaz) ---
  const lookupWord = async (itemId: string, text: string, word: string, start: number) => {
    const sentence = sentenceAt(text, start);
    const cached = getCachedDefinition(word, sentence);
    const base = { itemId, word, start, sentence };
    const set = (l: Lookup) => {
      lookupRef.current = l;
      setLookup(l);
    };
    if (cached) return set({ ...base, status: 'done', info: cached });
    set({ ...base, status: 'loading' });
    const still = () => {
      const c = lookupRef.current;
      return c && c.itemId === itemId && c.start === start && c.word === word;
    };
    try {
      const info = await defineWord(word, sentence, settingsRef.current.apiUrl);
      if (still()) set({ ...base, status: 'done', info });
    } catch (e: any) {
      if (still()) set({ ...base, status: 'error', error: String(e?.message ?? e) });
    }
  };
  const closeLookup = () => {
    lookupRef.current = null;
    setLookup(null);
  };

  const setSetting = <K extends keyof OcrSettings>(key: K, value: OcrSettings[K]) => {
    const next = { ...settingsRef.current, [key]: value };
    settingsRef.current = next;
    setSettings(next);
    saveJSON(SETTINGS_KEY, next);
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

  // --- Web: Ctrl+V ile yapıştırma ve sürükle-bırak ---
  useEffect(() => {
    if (!IS_WEB) return;
    const onPaste = (e: ClipboardEvent) => {
      if (e.clipboardData?.files.length) {
        e.preventDefault();
        addFiles(e.clipboardData.files);
      }
    };
    const onDragOver = (e: DragEvent) => e.preventDefault();
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      addFiles(e.dataTransfer?.files);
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
    setMessage('Panoya kopyalandı.');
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

  return (
    <View style={styles.root}>
    <ScrollView style={styles.root} contentContainerStyle={styles.container}>
      <Text style={styles.title}>Not OCR</Text>
      <Text style={styles.subtitle}>Fotoğraftaki yazıyı metne çevir</Text>

      {/* Ayarlar */}
      <View style={styles.card}>
        <Text style={styles.label}>Belge türü (varsayılan; her görselde ayrıca değiştirilebilir)</Text>
        <View style={styles.row}>
          {DOC_TYPES.map((d) => (
            <Chip
              key={d}
              label={DOC_TYPE_LABEL[d]}
              active={settings.docType === d}
              onPress={() => setSetting('docType', d)}
            />
          ))}
        </View>
        <Text style={styles.hint}>
          Basılı → Tesseract · El yazısı/Karışık → Google Vision · Otomatik → önce Tesseract, güven
          düşükse Google Vision
        </Text>
        {!!docTypeWarning(settings.docType, caps.vision) && (
          <Text style={styles.warn}>⚠ {docTypeWarning(settings.docType, caps.vision)}</Text>
        )}
        {settings.docType === 'auto' && (
          <View style={[styles.row, { alignItems: 'center' }]}>
            <Text>Google Vision'a geçiş eşiği (Tesseract güveni %)</Text>
            <TextInput
              style={[styles.input, { width: 64 }]}
              keyboardType="numeric"
              value={String(settings.autoThreshold)}
              onChangeText={(v) => {
                const n = parseInt(v.replace(/\D/g, ''), 10);
                setSetting('autoThreshold', isNaN(n) ? 0 : Math.min(100, n));
              }}
            />
          </View>
        )}

        <Text style={caps.online ? styles.hint : styles.warn}>
          {caps.online
            ? `Sunucu: bağlı · Google Vision ${caps.vision ? '✓' : '✗ (anahtar yok)'} · Kelime anlamı ${caps.define ? '✓' : '✗ (anahtar yok)'}`
            : `⚠ Sunucuya ulaşılamıyor (${apiBase(settings.apiUrl)}). Sadece Tesseract çalışır, kelime anlamı kapalı.`}
        </Text>

        <Text style={styles.label}>Metnin dili</Text>
        <View style={styles.row}>
          {(['eng', 'tur', 'eng+tur'] as LangCode[]).map((l) => (
            <Chip
              key={l}
              label={l === 'eng' ? 'İngilizce' : l === 'tur' ? 'Türkçe' : 'İngilizce + Türkçe'}
              active={settings.lang === l}
              onPress={() => setSetting('lang', l)}
            />
          ))}
        </View>

        <Toggle
          label="Görüntüyü iyileştir – Tesseract için (gri ton, kontrast, ölçekleme)"
          value={settings.enhance}
          onChange={(v) => setSetting('enhance', v)}
        />
        <Toggle
          label="Siyah-beyaz yap – Tesseract için (gölgeli / loş fotoğraflar)"
          value={settings.binarize}
          onChange={(v) => setSetting('binarize', v)}
        />
        <Toggle
          label="Satırları birleştir (paragraf halinde metin)"
          value={settings.mergeLines}
          onChange={(v) => setSetting('mergeLines', v)}
        />

        <Pressable onPress={() => setShowAdvanced((x) => !x)}>
          <Text style={[styles.label, { color: '#1a73e8' }]}>
            {showAdvanced ? '▾' : '▸'} Gelişmiş
          </Text>
        </Pressable>
        {showAdvanced && (
          <>
            <Text style={styles.hint}>Motor seçimi (belge türü yönlendirmesini ezer)</Text>
            <View style={styles.row}>
              {(['route', 'local', 'cloud'] as EngineOverride[]).map((o) => (
                <Chip
                  key={o}
                  label={o === 'route' ? 'Belge türüne göre' : `Hep ${ENGINE_LABEL[o]}`}
                  active={settings.engineOverride === o}
                  onPress={() => setSetting('engineOverride', o)}
                />
              ))}
            </View>
            <Text style={styles.hint}>Sunucu adresi (boş: {DEFAULT_API_URL})</Text>
            <TextInput
              style={styles.input}
              value={settings.apiUrl}
              onChangeText={(v) => setSetting('apiUrl', v)}
              placeholder={DEFAULT_API_URL}
              autoCapitalize="none"
              autoCorrect={false}
            />
          </>
        )}
      </View>

      {/* Aksiyonlar */}
      <View style={styles.row}>
        <Btn label="📁 Fotoğraf seç" onPress={pickFromLibrary} primary />
        <Btn label="📷 Fotoğraf çek" onPress={takePhoto} primary />
        {IS_WEB && <Btn label="📄 PDF seç" onPress={pickPdf} primary />}
        {items.length > 0 && <Btn label="↻ Tümünü yeniden işle" onPress={rerunAll} />}
        {items.length > 0 && <Btn label="Temizle" onPress={clearAll} />}
      </View>
      {IS_WEB && (
        <Text style={styles.hint}>
          Görseli Ctrl+V ile yapıştırabilir veya görsel/PDF'i sayfaya sürükleyip bırakabilirsin.
          Metin katmanı olan PDF'lerde OCR yapılmaz, metin doğrudan alınır.
        </Text>
      )}
      {!!message && <Text style={styles.message}>{message}</Text>}
      {busy && (
        <View style={[styles.row, { alignItems: 'center' }]}>
          <ActivityIndicator />
          <Text style={styles.hint}>
            İşleniyor… ({doneCount}/{items.length})
          </Text>
        </View>
      )}

      {/* Sonuçlar */}
      {items.map((it) => (
        <View key={it.id} style={styles.card}>
          <View style={styles.itemHeader}>
            {it.uri ? (
              <Image source={{ uri: it.uri }} style={styles.thumb} resizeMode="contain" />
            ) : (
              <View style={[styles.thumb, { alignItems: 'center', justifyContent: 'center' }]}>
                <Text style={{ fontSize: 32 }}>📄</Text>
              </View>
            )}
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.itemName} numberOfLines={1}>
                {it.name}
              </Text>
              <Text style={[styles.status, styles[`st_${it.status}`]]}>
                {STATUS_LABEL[it.status]}
                {it.status === 'isleniyor' &&
                  ` – ${it.stage || '...'} ${Math.round(it.progress * 100)}%`}
              </Text>
              {!it.fromPdfText && (
                <View style={styles.row}>
                  {DOC_TYPES.map((d) => (
                    <Chip
                      key={d}
                      small
                      label={DOC_TYPE_LABEL[d]}
                      active={(it.docType ?? settings.docType) === d}
                      onPress={() => setItemDocType(it.id, d)}
                    />
                  ))}
                </View>
              )}
              {it.status === 'tamam' && (
                <Text style={styles.hint}>
                  {it.fromPdfText
                    ? 'PDF metin katmanı (OCR yok)  ·  '
                    : it.engine
                      ? `Motor: ${ENGINE_LABEL[it.engine]}  ·  `
                      : ''}
                  {it.confidence != null ? `Güven: ${Math.round(it.confidence)}%  ·  ` : ''}
                  {it.ms != null ? `${(it.ms / 1000).toFixed(1)} sn  ·  ` : ''}
                  {it.text.length} karakter
                  {it.edited ? '  ·  düzenlendi' : ''}
                </Text>
              )}
              {it.status === 'tamam' && !!it.fallbackReason && (
                <Text style={styles.hint}>↪ Google Vision'a geçildi: {it.fallbackReason}</Text>
              )}
              {it.status === 'tamam' && !!it.warning && (
                <Text style={styles.warn}>⚠ {it.warning}</Text>
              )}
              {it.status === 'hata' && <Text style={styles.error}>{it.error}</Text>}
              <View style={styles.row}>
                {it.status === 'tamam' && <Btn small label="Kopyala" onPress={() => copy(it.text)} />}
                {it.status === 'tamam' && !!it.text && (
                  <Btn
                    small
                    label={it.editing ? '📖 Okuma modu' : '✏️ Düzenle'}
                    onPress={() => {
                      if (lookup?.itemId === it.id) closeLookup();
                      patchItem(it.id, { editing: !it.editing });
                    }}
                  />
                )}
                {it.status !== 'isleniyor' && !it.fromPdfText && (
                  <Btn small label="Yeniden işle" onPress={() => rerun(it.id)} />
                )}
                {it.status !== 'isleniyor' && (
                  <Btn small label="Sil" onPress={() => removeItem(it.id)} />
                )}
              </View>
            </View>
          </View>
          {it.status === 'tamam' &&
            (it.text ? (
              it.editing ? (
                <TextInput
                  style={styles.textArea}
                  multiline
                  value={it.text}
                  onChangeText={(v) => patchItem(it.id, { text: v, edited: true })}
                />
              ) : (
                <>
                  <View style={styles.readBox}>
                    <TappableText
                      text={it.text}
                      selectedStart={lookup?.itemId === it.id ? lookup.start : undefined}
                      onWord={(w, start) => lookupWord(it.id, it.text, w, start)}
                    />
                  </View>
                </>
              )
            ) : (
              <Text style={styles.hint}>Metin bulunamadı.</Text>
            ))}
        </View>
      ))}

      {doneCount > 1 && !!combinedText && (
        <View style={styles.card}>
          <Text style={styles.label}>Tüm metin ({doneCount} görsel)</Text>
          <View style={styles.row}>
            <Btn small label="Tümünü kopyala" onPress={() => copy(combinedText)} />
            {IS_WEB && <Btn small label=".txt indir" onPress={downloadTxt} />}
          </View>
          <TextInput style={[styles.textArea, { minHeight: 200 }]} multiline value={combinedText} editable={false} />
        </View>
      )}
      {doneCount === 1 && IS_WEB && (
        <View style={styles.row}>
          <Btn small label=".txt indir" onPress={downloadTxt} />
        </View>
      )}
      {/* alttaki sabit anlam kartı içeriği örtmesin */}
      {lookup && <View style={{ height: 180 }} />}
    </ScrollView>

    {/* Anlam kartı: ekranın altında sabit, uzun metinde de görünür */}
    {lookup && (
      <View style={styles.sheet}>
        <WordPanel
          lookup={lookup}
          onClose={closeLookup}
          onRetry={() => {
            const it = itemsRef.current.find((x) => x.id === lookup.itemId);
            if (it) lookupWord(it.id, it.text, lookup.word, lookup.start);
          }}
        />
      </View>
    )}
    </View>
  );
}

// --- küçük bileşenler ---
function Btn(props: { label: string; onPress: () => void; primary?: boolean; small?: boolean }) {
  return (
    <Pressable
      onPress={props.onPress}
      style={({ pressed }) => [
        styles.btn,
        props.primary && styles.btnPrimary,
        props.small && styles.btnSmall,
        pressed && { opacity: 0.7 },
      ]}
    >
      <Text style={[styles.btnText, props.primary && { color: '#fff' }]}>{props.label}</Text>
    </Pressable>
  );
}

function Chip(props: { label: string; active: boolean; onPress: () => void; small?: boolean }) {
  return (
    <Pressable
      onPress={props.onPress}
      style={[styles.chip, props.small && styles.chipSmall, props.active && styles.chipActive]}
    >
      <Text style={[styles.chipText, props.active && { color: '#fff' }]}>{props.label}</Text>
    </Pressable>
  );
}

function Toggle(props: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={[styles.row, { alignItems: 'center', marginTop: 8 }]}>
      <Switch value={props.value} onValueChange={props.onChange} />
      <Text style={{ flex: 1 }}>{props.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f4f5f7' },
  container: { padding: 16, gap: 12, width: '100%', maxWidth: 900, alignSelf: 'center' },
  title: { fontSize: 26, fontWeight: '700' },
  subtitle: { color: '#666', marginTop: -8 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 12,
    gap: 6,
    borderWidth: 1,
    borderColor: '#e3e5e8',
  },
  label: { fontWeight: '600', marginTop: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  hint: { color: '#777', fontSize: 12 },
  message: { color: '#1a5fb4' },
  error: { color: '#c01c28', fontSize: 13 },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 6,
    padding: 8,
    backgroundColor: '#fff',
  },
  btn: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: '#e8eaed',
  },
  btnPrimary: { backgroundColor: '#1a73e8' },
  btnSmall: { paddingVertical: 6, paddingHorizontal: 10 },
  btnText: { fontWeight: '600', color: '#222' },
  chip: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#1a73e8',
  },
  chipActive: { backgroundColor: '#1a73e8' },
  chipSmall: { paddingVertical: 3, paddingHorizontal: 8 },
  warn: { color: '#b35c00', fontSize: 12 },
  chipText: { color: '#1a73e8' },
  itemHeader: { flexDirection: 'row', gap: 12 },
  thumb: { width: 110, height: 140, backgroundColor: '#eee', borderRadius: 6 },
  itemName: { fontWeight: '600' },
  status: { fontWeight: '600' },
  st_bekliyor: { color: '#777' },
  st_isleniyor: { color: '#1a73e8' },
  st_tamam: { color: '#26a269' },
  st_hata: { color: '#c01c28' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: 12,
    width: '100%',
    maxWidth: 900,
    alignSelf: 'center',
  },
  readBox: {
    borderWidth: 1,
    borderColor: '#eee',
    borderRadius: 6,
    padding: 10,
    backgroundColor: '#fcfcfc',
  },
  textArea: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 6,
    padding: 10,
    minHeight: 140,
    fontSize: 15,
    lineHeight: 22,
    textAlignVertical: 'top',
    backgroundColor: '#fcfcfc',
  },
});
