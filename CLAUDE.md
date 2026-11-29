# Not OCR

Ders notu fotoğraflarını/PDF'lerini (basılı metin) metne çeviren, kelimeye dokununca İngilizce anlamı gösteren ve diyalogları karakter sesleriyle okuyan uygulama. Web + Android (iOS hedef değil). Öncelik işlevsellik; arayüz cilası en sona.

## Teknoloji
Expo SDK 58 (React Native + react-native-web), TypeScript. Expo Router YOK: giriş `index.ts` → `App.tsx` → `src/screens/OcrScreen.tsx`.
Expo API'leri sürümden sürüme değişiyor; ezberden yazma, https://docs.expo.dev/versions/v58.0.0/ belgesine bak.

## Yapı
- Ekranlar: `App.tsx` route durumu (`src/navigation.ts`) → Library (dersler) → Book (içindekiler) → Page (okuma); Import = `OcrScreen` (hep açık kalır, gizlenir; OCR kuyruğu kaybolmasın).
- `src/vocab/model.ts` — kişisel sözlük: kelime (lemma) → anlamlar → bağlam cümleleri. Okurken eşleşme `forms` (görülen hâller) ile. `/api/define` sözlükteki tanımları `known` olarak alır, `same_as` (1..n, 0=yeni anlam) döner. Değişiklik `useVocab().update(fn)` ile.
- `src/library/model.ts` — Ders → Bölüm → Sayfa; sıra dizilerle tutulur, fonksiyonlar saf. Değişiklik her zaman `useLibrary().update(fn)` ile (kalıcı kayıt + silinen görsellerin temizliği orada). Depo: `db.web.ts` IndexedDB (`kv`: kütüphane JSON, `images`: JPEG Blob), `db.ts` mobil yer tutucu.
- `src/ocr/index.ts` — `runOcr()` ve `planRoute()`: belge türüne göre motor seçimi (Basılı→local, El yazısı/Karışık→cloud, Otomatik→local, güven < eşik ve sunucuda Vision varsa cloud). Yönlendirme mantığı sadece burada, arayüzde değil.
- `local` motor = web'de Tesseract.js (CDN, `tesseract.web.ts`), mobilde ML Kit olacak (`tesseract.ts`). `cloud` = Google Vision, backend üzerinden (`googleVision.ts`).
- `server/` — Cloudflare Worker (ayrı npm projesi, kendi tsconfig'i): `/api/health`, `/api/vision`, `/api/define`. API anahtarları SADECE burada (`server/.dev.vars`, yayında `wrangler secret`). İstemciye anahtar ya da Anthropic SDK'sı koyma.
- `src/api/client.ts` backend istemcisi + yetenekler; `src/dictionary/define.ts` kelime anlamı (backend → Claude Haiku) + önbellek; `src/components/TappableText.tsx` dokunulabilir metin + anlam kartı.
- Seslendirme (`src/speech/`): `/api/script` (Claude Haiku) sayfayı konuşmacılara böler ve cinsiyeti bağlamdan çıkarır → `page.script` (metin hash'iyle). Karakter → ses dersin `cast`'inde (`mergeCast`, var olanın sesi değişmez; kullanıcı `ListenPanel`'den seçer). `/api/tts` Deepgram Aura-2 (anahtar yoksa Gemini `gemini-3.8-flash-lite-tts`), 8 ses yuvası (Deepgram karşılığı `server/src/speech.ts` DEEPGRAM_VOICE) (`voices.ts` = `server/src/speech.ts` VOICES). `player.web.ts` bellek, `player.ts` expo-audio + önbellek dosyası.
- OCR basılı notlara göre ayarlı (varsayılan Basılı + satır birleştirme). `cleanText` diyalog satırlarını (tire, "Tom:", ":" ile biten satır) ve başlıkları birleştirmez.
- `src/ocr/image*.ts` ön işleme, `src/ocr/pdf*.ts` PDF (pdf.js CDN), `src/utils/text.ts` cleanText + tokenize, `src/utils/storage.ts` ayarlar.

## Arayüz
- Yön: "Soft UI Evolution" (ui-ux-pro-max): yumuşak katmanlı gölgeler (`shadow(c, 1|2|3)`), yuvarlak köşeler, ölçülü kontrast.
- Renk/boşluk/yazı/gölge/hareket `src/theme.ts`'ten. Bileşende ham hex yazma; stiller `makeStyles((c) => ({...}))`.
- Görünüm kullanıcı tercihi (`AppearanceProvider`, Ayarlar ekranı): tema Sistem/Açık/Koyu, vurgu rengi (indigo/ocean/mint/rose), okuma zemini (white/sepia/gray). Palet `buildPalette()` ile üretilir; yeni renk eklerken açık ve koyu modda ≥4.5:1 kontrastı hesapla.
- Silme onayı `confirmAsync()` → uygulama içi pencere (`components/Dialog.tsx`); `window.confirm` kullanma.
- Yazı: arayüz Plus Jakarta Sans, okuma Literata (App.tsx'te yüklenir). Kalınlık için `ff.bold` vb. kullan, `fontWeight` YAZMA (sahte kalın olur).
- Ders kapak renkleri `coverColors(id+başlık)`; hepsi beyaz yazıyla ≥4.5:1.
- Ortak parçalar `src/components/ui.tsx` (Screen, Header, Card, Btn, IconBtn, Chip, Segmented, Field, Toggle, Badge, EmptyState, Row, ItemRow, PressableScale, FadeIn), `Toast.tsx` (`useToast()` kısa onay mesajı), `NavBar.tsx` (telefonda alt sekmeler, genişte üst çubuk; okuma ekranında gizli).
- Hareket `motion` süreleri; `useReducedMotion()` açıksa animasyon yok.
- İkonlar Ionicons; emoji ikon kullanma. Her ikon-butonun `label`'ı (erişilebilir ad) var, dokunma alanı ≥44.
- Web'de ekranlar tarayıcı geçmişine yazılır (geri tuşu çalışır). 375 px ve koyu modda kontrol et.

## Mobil
- Platform dosyaları: `ocr/tesseract.ts` = ML Kit (`expo-mlkit-ocr`, `require` ile korumalı: Expo Go'da yok), `ocr/image.ts` = expo-image-manipulator, `library/db.ts` = expo-file-system (Paths.document/notocr), `utils/storage.ts` = expo-sqlite/kv-store (senkron).
- ML Kit güven skoru vermez → Otomatik mod "az harf" ölçütüyle buluta geçer (`MIN_LETTERS`).
- Sunucu adresi telefonda `Constants.expoConfig.hostUri`'den türetilir. Sunucuyu yerel ağa açmak kullanıcının kararı (anahtarlar orada).
- Geliştirme derlemesi: `npm run android` (= `expo run:android`). `android/`, `ios/` git dışı (prebuild ile üretilir); elle düzenleme, `app.json` ve eklentilerle ayarla.
- Güvenli alanlar `react-native-safe-area-context` (Screen üstü, NavBar ve okuma çubuğu altı).

## Kurallar
- Platforma özel kod: `x.web.ts` web'de, `x.ts` mobilde (Metro otomatik seçer). İkisi aynı dışa aktarımları sunmalı.
- Tesseract.js ve pdf.js npm'den değil, sabit sürümlü CDN adresinden yüklenir (Metro bundling sorunları).
- Paket eklerken `npx expo install <paket>` kullan.
- İş bitmeden `npx tsc --noEmit` çalıştır.
- Kullanıcıyla Türkçe yazış; kod yorumları Türkçe.
- Token tasarrufu: dosyayı baştan yazma, sadece gereken yeri düzenle.

## Komutlar
- `npm install` — kurulum
- `npx expo start --web` — web'de çalıştır (http://localhost:8081)
- `npx tsc --noEmit` — tip kontrolü (uygulama); `cd server && npx tsc --noEmit` (backend)
- `cd server && npx wrangler dev` — backend'i yerelde çalıştır (http://localhost:8787); `baslat.bat` ikisini birden açar
