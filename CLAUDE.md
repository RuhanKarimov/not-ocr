# Not OCR

Ders notu fotoğraflarını/PDF'lerini metne çeviren uygulama (basılı, el yazısı, karışık). Sonraki aşama: metindeki kelimeye dokununca İngilizce anlamı. Önce web, sonra aynı kodla Android/iOS. Öncelik işlevsellik; arayüz cilası en sona.

## Teknoloji
Expo SDK 58 (React Native + react-native-web), TypeScript. Expo Router YOK: giriş `index.ts` → `App.tsx` → `src/screens/OcrScreen.tsx`.
Expo API'leri sürümden sürüme değişiyor; ezberden yazma, https://docs.expo.dev/versions/v58.0.0/ belgesine bak.

## Yapı
- `src/ocr/index.ts` — `runOcr()` ve `planRoute()`: belge türüne göre motor seçimi (Basılı→local, El yazısı/Karışık→cloud, Otomatik→local, güven < eşik ve anahtar varsa cloud). Yönlendirme mantığı sadece burada, arayüzde değil.
- `local` motor = web'de Tesseract.js (CDN, `tesseract.web.ts`), mobilde ML Kit olacak (`tesseract.ts`). `cloud` = Google Vision REST (`googleVision.ts`).
- `src/dictionary/define.ts` — kelimeye dokununca anlam: Claude Haiku (`@anthropic-ai/sdk`, `messages.parse` + zod), kelime+cümle önbelleği. `src/components/TappableText.tsx` dokunulabilir metin + anlam kartı.
- `metro.config.js` — `@anthropic-ai/sdk` CommonJS derlemesinden yüklenir (ESM derlemesi dev modda döngüsel import hatası veriyor); kaldırma.
- `src/ocr/image*.ts` ön işleme, `src/ocr/pdf*.ts` PDF (pdf.js CDN), `src/utils/text.ts` cleanText + tokenize, `src/utils/storage.ts` ayarlar.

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
- `npx tsc --noEmit` — tip kontrolü
