# Not OCR

Ders notu fotoğraflarını/PDF'lerini metne çeviren uygulama (basılı, el yazısı, karışık). Sonraki aşama: metindeki kelimeye dokununca İngilizce anlamı. Önce web, sonra aynı kodla Android/iOS. Öncelik işlevsellik; arayüz cilası en sona.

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
- `src/ocr/image*.ts` ön işleme, `src/ocr/pdf*.ts` PDF (pdf.js CDN), `src/utils/text.ts` cleanText + tokenize, `src/utils/storage.ts` ayarlar.

## Arayüz
- Renk/boşluk/yazı `src/theme.ts`'ten (açık + koyu mod). Bileşende ham hex yazma; stiller `makeStyles((c) => ({...}))`.
- Ortak parçalar `src/components/ui.tsx`: Screen, Header, Card, Btn, IconBtn, Chip, Field, Toggle, Badge, EmptyState, Row, ItemRow (dar ekranda işlem ikonları alt satıra iner).
- İkonlar `@expo/vector-icons` Ionicons; emoji ikon kullanma. Her ikon-butonun `label`'ı (erişilebilir ad) var, dokunma alanı ≥44.
- Okuma metni serif (`readingFont`), içerik genişliği `MAX_WIDTH`. 375 px genişlikte kontrol et.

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
