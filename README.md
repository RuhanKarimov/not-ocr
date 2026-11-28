# Not OCR

Ders notu fotoğraflarını metne (string) çeviren uygulama. Expo (React Native + react-native-web) ile yazıldı: şimdi web'de çalışıyor, aynı kod ileride Android/iOS'a taşınacak.

## Kurulum (bir kere)

1. Node.js LTS kurulu olmalı: https://nodejs.org
2. `kurulum.bat` dosyasına çift tıkla (ya da `npm install`).

## Çalıştırma

`baslat.bat` dosyasına çift tıkla (ya da `npx expo start --web`), tarayıcıda http://localhost:8081 adresini aç.

## Kütüphane: Ders → Bölüm → Sayfa

Notlar kitap gibi düzenlenir:
- **Ders** (kitap): ör. "Biyoloji 101". Ana ekranda listelenir; adı değiştirilebilir, sırası ▲▼ ile ayarlanır.
- **Bölüm** (konu başlığı): her ders "Genel" bölümüyle başlar; yeni bölüm eklenebilir, adı değiştirilebilir, sırası ayarlanabilir.
- **Sayfa**: ders boyunca numaralıdır (s. 1, 2, 3…). Bölüm içinde ▲▼ ile sıralanır, "Taşı…" ile başka bölüme ya da başka derse taşınır.
- Sayfa eklemek için bölümdeki **"+ Sayfa ekle"**: fotoğraf/PDF eklenir, OCR biter, "N sayfayı kaydet → Ders › Bölüm" ile o bölümün sonuna listedeki sırayla eklenir.
- **Okuma**: sayfada önceki/sonraki ile kitap gibi gezilir; kelimeye dokununca anlam gelir, asıl fotoğraf gösterilebilir, metin düzenlenebilir.
- Silme işlemleri onay ister ve geri alınamaz.

Veriler tarayıcıda **IndexedDB**'de saklanır (metin + sıkıştırılmış fotoğraf, sayfa başına ~200-400 KB). Tarayıcı verileri temizlenirse notlar da silinir. Mobilde kalıcı depolama 8. adımda eklenecek.

## Ayarlar

Alt/üst çubuktaki **Ayarlar** sekmesinden: tema (Sistem / Açık / Koyu), vurgu rengi (Çivit, Okyanus, Nane, Gül), okuma zemini (Beyaz, Sepya, Gri) ve okuma yazı boyutu. Tercihler bu cihazda saklanır. Bekleyen tasarım kararları: [docs/karar-bekleyenler.md](docs/karar-bekleyenler.md).

## Sözlüğüm (kişisel kelime listesi)

Okurken bir kelimeye dokununca anlam kartında sözlük durumu ve uygun işlem görünür:
- **Sözlükte yok** → "＋ Sözlüğe ekle".
- **Sözlükte var, bu cümlede aynı anlam** → "Bu anlam sözlüğünde var (2. anlam)" + "＋ Bu cümleyi örnek olarak ekle".
- **Sözlükte var ama bu cümlede farklı anlam** (ör. *bank*: banka / nehir kıyısı) → "＋ Yeni anlam olarak ekle".
- **Bu cümle zaten kayıtlı** → istek atılmadan kayıtlı anlam gösterilir.

Aynı anlam mı farklı mı kararını sunucu verir: kayıtlı tanımlar isteğe eklenir, Claude bu cümledeki anlamın hangisi olduğunu (`same_as`) söyler.

Sözlükte "öğreniyorum" durumundaki kelimeler okurken **altı noktalı çizgiyle** işaretlenir; "✓ Öğrendim" denince işaret kalkar (yeni bir anlam eklenirse tekrar "öğreniyorum"a döner). Sözlüğüm ekranında filtre (öğreniyorum / öğrendim / tümü), arama, sıralama; her anlamın altında notlarda görüldüğü cümleler ve o sayfaya bağlantı var.

## Not ekleme ekranı

- **Fotoğraf seç**: birden fazla fotoğraf seçilebilir, sırayla işlenir.
- **Fotoğraf çek**: telefondan açınca kamerayı kullanır.
- Web'de **Ctrl+V** ile yapıştırma ve **sürükle-bırak** da çalışır.
- **PDF seç** (web): metin katmanı olan sayfaların metni OCR'sız alınır; taranmış sayfalar görsele çevrilip OCR'a gider.

## Belge türü ve motor yönlendirmesi

Ayarlardaki **belge türü** varsayılandır; her görselin kartında ayrıca değiştirilebilir (değiştirince o görsel yeniden işlenir).

| Belge türü | Motor |
|---|---|
| Basılı | Tesseract |
| El yazısı / Karışık | Google Vision (sunucuda yoksa Tesseract + uyarı) |
| Otomatik (varsayılan) | Önce Tesseract; güven eşiğin (varsayılan %70) altındaysa ve sunucuda Google Vision varsa ona geçer |

Sonuç kartında kullanılan motor, geçiş yapıldıysa nedeni ve uyarılar görünür. *Gelişmiş* altındaki motor seçimi yönlendirmeyi elle ezer.
- Çıkan metin düzenlenebilir. Görsel başına kopyalama, toplu kopyalama ve `.txt` indirme var.

## OCR motorları

| Motor | Ücret | İyi olduğu durum | Zayıf olduğu durum |
|---|---|---|---|
| Tesseract.js | Ücretsiz, tarayıcıda çalışır | Basılı metin, slayt, kitap sayfası | El yazısı, eğik ve bulanık fotoğraflar |
| Google Cloud Vision | Ayda 1000 görsel ücretsiz (faturalandırma hesabı gerekir) | El yazısı, kötü ışık, karışık düzen | — |

İlk Tesseract çalıştırmasında dil modeli (~10-20 MB) internetten indirilir, sonra tarayıcı önbellekte tutar.

**Tesseract ayarları**
- *Görüntüyü iyileştir*: gri ton, kontrast ve ölçekleme uygular. Genelde açık kalmalı.
- *Siyah-beyaz yap*: gölgeli veya loş fotoğraflarda aç. Temiz taramalarda kapalı kalması daha iyi olabilir.
- *Satırları birleştir*: satır sonlarını kaldırır, satır sonunda bölünmüş kelimeleri birleştirir (infor-/mation → information).

**Google Vision API anahtarı almak**
1. https://console.cloud.google.com adresinde bir proje oluştur ve faturalandırmayı etkinleştir.
2. "Cloud Vision API"yi etkinleştir.
3. APIs & Services → Credentials → Create credentials → API key.
4. Güvenlik için anahtarı sadece "Cloud Vision API" ile sınırla.
5. Anahtarı `server/.dev.vars` dosyasına `GOOGLE_VISION_API_KEY=` satırına yaz.

## Backend (server/)

API anahtarları (Google Vision, Anthropic) tarayıcıda değil, **Cloudflare Worker** olarak yazılmış ince bir sunucuda durur. Uygulama sadece bu sunucuyla konuşur.

**Neden Cloudflare Worker?** Proje Expo Router kullanmadığı için Expo API routes yapıyı değiştirmeyi gerektirirdi. Express sunucusu ise ayrıca barındırılıp bakımı yapılmalı. Worker ücretsiz katmanda çalışıyor, sunucu bakımı yok, anahtarlar şifreli "secret" olarak saklanıyor, aynı adres web ve mobil için kullanılıyor.

**Uçlar:** `GET /api/health` (hangi özellik açık), `POST /api/vision` (görsel → metin), `POST /api/define` (kelime + cümle + sözlükteki anlamlar → anlam + hangi kayıtlı anlamla aynı). Genel amaçlı proxy değil; girdiler boyutla sınırlı, IP başına dakikada 60 istek, tarayıcıdan sadece `ALLOWED_ORIGINS` adreslerine izin var.

**Yerelde:**
1. `server/.dev.vars` dosyasına anahtarları yaz (şablon: `server/.dev.vars.example`; bu dosya git'e girmez). Boş bırakılan özellik kapalı olur.
2. `baslat.bat` hem backend'i (http://localhost:8787, ayrı pencere) hem uygulamayı açar. Elle: `cd server && npx wrangler dev`.
3. Uygulamadaki ayarlarda sunucu durumu görünür (bağlı / hangi özellik açık).

**Yayına almak (Cloudflare hesabı gerekir):**
1. `cd server`, `npx wrangler login`
2. `npx wrangler secret put ANTHROPIC_API_KEY` ve `npx wrangler secret put GOOGLE_VISION_API_KEY`
3. `wrangler.jsonc` içindeki `ALLOWED_ORIGINS`'e web uygulamasının yayın adresini ekle, sonra `npx wrangler deploy`
4. Uygulamayı `EXPO_PUBLIC_API_URL=<worker adresi>` ile derle (ya da ayarlar → Gelişmiş → Sunucu adresi).

**Bilinen sınır:** CORS sadece tarayıcıları durdurur; kullanıcı girişi olmadığı için adresi bilen biri istek atabilir. IP sınırı ve harcama limiti bunu sınırlar. Uygulama geniş kitleye açılmadan önce kullanıcı doğrulaması (giriş ya da mobilde uygulama doğrulaması) eklenmeli. Anthropic ve Google konsollarında harcama limiti koy.

## Kod yapısı

```
App.tsx, index.ts            giriş + basit ekran yönetimi (src/navigation.ts)
src/
    screens/LibraryScreen.tsx  dersler listesi (ana ekran)
    screens/BookScreen.tsx   ders içindekiler: bölümler + numaralı sayfalar
    screens/PageScreen.tsx   sayfa okuma (önceki/sonraki, kelime anlamı)
    screens/OcrScreen.tsx    not ekleme: OCR kuyruğu + derse kaydetme
    screens/VocabScreen.tsx  Sözlüğüm
    vocab/model.ts           sözlük: kelime → anlamlar → bağlam cümleleri (saf fonksiyonlar)
    vocab/VocabContext.tsx   sözlük durumu + kalıcı kayıt (IndexedDB 'vocab')
    library/model.ts         Ders/Bölüm/Sayfa veri modeli (saf fonksiyonlar)
    library/LibraryContext.tsx  kütüphane durumu + kalıcı kayıt
    library/db.web.ts        IndexedDB (web); db.ts mobil yer tutucu
    components/ui.tsx        ortak butonlar, stiller
    settings.ts              ayarlar (localStorage)
    ocr/index.ts             runOcr() + planRoute(): belge türüne göre motor yönlendirmesi
    ocr/pdf.web.ts           pdf.js (CDN): metin katmanı / sayfayı görsele çevirme
    ocr/pdf.ts               mobil yer tutucu
    ocr/tesseract.web.ts     Tesseract.js (web)
    ocr/tesseract.ts         mobil yer tutucu (ileride ML Kit)
    ocr/googleVision.ts      Google Vision (backend üzerinden)
    ocr/image.web.ts         canvas ön işleme (web)
    ocr/image.ts             mobil sürüm
    api/client.ts            backend istemcisi + sunucu yetenekleri (health)
    dictionary/define.ts     kelime anlamı (backend) + önbellek
    components/TappableText.tsx  dokunulabilir metin + anlam kartı
    utils/text.ts            metin temizleme, tokenize(), sentenceAt()
    utils/storage.ts         ayarları saklama
server/                      Cloudflare Worker (ayrı npm projesi)
    src/index.ts             uçlar, CORS, IP sınırı, girdi kontrolü
    src/define.ts            Claude Haiku (@anthropic-ai/sdk)
    src/vision.ts            Google Vision REST
    wrangler.jsonc           Worker ayarları
```

`.web.ts` ile biten dosyaları Metro web'de, uzantısız olanları mobilde otomatik seçer. Mobil sürüme geçerken sadece `tesseract.ts` ve `image.ts` doldurulacak.

## Mobil (Android / iOS)

Aynı kod telefonda da çalışır; platforma özel kısımlar `x.ts` (mobil) / `x.web.ts` (web) dosyalarında:

| Konu | Web | Mobil |
|---|---|---|
| Cihazda OCR | Tesseract.js | Google ML Kit (`expo-mlkit-ocr`), güven skoru yok |
| Kütüphane + fotoğraflar | IndexedDB | Uygulama belgeler klasörü (`expo-file-system`) |
| Ayarlar, sözlük önbelleği | localStorage | SQLite anahtar-değer (`expo-sqlite/kv-store`) |
| PDF | pdf.js | henüz yok |

**Çalıştırma:** ML Kit yerel modül olduğu için **Expo Go'da cihazda OCR çalışmaz** (Otomatik mod sunucuda Google Vision varsa ona geçer, yoksa açıklayıcı hata verir). Tam sürüm için geliştirme derlemesi:

```
npm run android     # = npx expo run:android  (Android Studio + bağlı telefon ya da emülatör gerekir)
```

Telefon, bilgisayardaki sunucuya `http://<bilgisayarın-ip'si>:8787` ile bağlanır (adres Expo'dan otomatik bulunur). Bunun için sunucunun yerel ağda dinlemesi gerekir; güvenlik notu ve diğer açık konular: [docs/karar-bekleyenler.md](docs/karar-bekleyenler.md) (#12–#16).

## Sorun giderme

- `expo install` sürüm uyarısı verirse `npx expo install --fix` çalıştır.
- Kelimeye dokununca "sunucuda yapılandırılmamış" (503) hatası: `server/.dev.vars` backend açıkken değiştirildiyse okunmaz. Backend penceresini kapatıp yeniden aç (ya da `baslat.bat`), sonra sayfayı yenile.
