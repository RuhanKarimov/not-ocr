# Not OCR

Ders notu fotoğraflarını metne (string) çeviren uygulama. Expo (React Native + react-native-web) ile yazıldı: şimdi web'de çalışıyor, aynı kod ileride Android/iOS'a taşınacak.

## Kurulum (bir kere)

1. Node.js LTS kurulu olmalı: https://nodejs.org
2. `kurulum.bat` dosyasına çift tıkla (ya da `npm install`).

## Çalıştırma

`baslat.bat` dosyasına çift tıkla (ya da `npx expo start --web`), tarayıcıda http://localhost:8081 adresini aç.

## Kullanım

- **Fotoğraf seç**: birden fazla fotoğraf seçilebilir, sırayla işlenir.
- **Fotoğraf çek**: telefondan açınca kamerayı kullanır.
- Web'de **Ctrl+V** ile yapıştırma ve **sürükle-bırak** da çalışır.
- **PDF seç** (web): metin katmanı olan sayfaların metni OCR'sız alınır; taranmış sayfalar görsele çevrilip OCR'a gider.

## Belge türü ve motor yönlendirmesi

Ayarlardaki **belge türü** varsayılandır; her görselin kartında ayrıca değiştirilebilir (değiştirince o görsel yeniden işlenir).

| Belge türü | Motor |
|---|---|
| Basılı | Tesseract |
| El yazısı / Karışık | Google Vision (anahtar yoksa Tesseract + uyarı) |
| Otomatik (varsayılan) | Önce Tesseract; güven eşiğin (varsayılan %70) altındaysa ve anahtar varsa Google Vision |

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
5. Anahtarı uygulamadaki alana yapıştır.

## Kod yapısı

```
App.tsx, index.ts            giriş (Expo blank-typescript şablonu)
src/
    screens/OcrScreen.tsx    arayüz + işlem kuyruğu
    ocr/index.ts             runOcr() + planRoute(): belge türüne göre motor yönlendirmesi
    ocr/pdf.web.ts           pdf.js (CDN): metin katmanı / sayfayı görsele çevirme
    ocr/pdf.ts               mobil yer tutucu
    ocr/tesseract.web.ts     Tesseract.js (web)
    ocr/tesseract.ts         mobil yer tutucu (ileride ML Kit)
    ocr/googleVision.ts      Google Vision REST (web + mobil)
    ocr/image.web.ts         canvas ön işleme (web)
    ocr/image.ts             mobil sürüm
    utils/text.ts            metin temizleme + tokenize() (kelimeye tıklama için hazır)
    utils/storage.ts         ayarları saklama
```

`.web.ts` ile biten dosyaları Metro web'de, uzantısız olanları mobilde otomatik seçer. Mobil sürüme geçerken sadece `tesseract.ts` ve `image.ts` doldurulacak.

## Sorun giderme

- `expo install` sürüm uyarısı verirse `npx expo install --fix` çalıştır.
