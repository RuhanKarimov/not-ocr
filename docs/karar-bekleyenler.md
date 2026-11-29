# Karar bekleyenler ve sonraya kalanlar

Kararsız kaldığım ya da senin onayını gerektiren konular. Her birinde ne yaptığımı (varsayılan) ve
neden sana bıraktığımı yazdım. Bakıp dönünce devam ederim.

## Arayüz / UX

| # | Konu | Şu anki varsayılan | Neden sana kaldı |
|---|---|---|---|
| 1 | **Uygulama adı** | "Notlarım" (logonun yanında) | Ürünün adı senin kararın. Tek satırla değişir (`src/components/NavBar.tsx`). |
| 2 | **Varsayılan vurgu rengi** | Çivit (indigo). Ayarlar'dan Okyanus / Nane / Gül seçilebiliyor | "Ferah" his kişisel; hangisinin varsayılan olacağını sen seç. |
| 3 | **Silme: onay mı, "Geri al" mı?** | Uygulama içi onay penceresi (tarayıcının gri kutusu yerine; Esc = Vazgeç) | "Sil → altta 5 sn 'Geri al'" daha akıcı ama silinen veriyi geçici tutmak gerekiyor; veri modelini etkiler. |
| 4 | **Tüm notlarda arama** | Yok | Kullanışlı olur (bir kelimenin hangi derste geçtiği). Kapsamı: sadece başlıklar mı, tüm metin mi? |
| 5 | **Sözlük tekrar modu (kartlar)** | Yok | Öğrenmeye çok yardımcı (öğreniyorum listesindeki kelimeleri kartla sorma). Ayrı bir özellik; istersen eklerim. |
| 6 | **Sürükleyerek sıralama** | ▲▼ butonları | Mobil adımında (dokunmatik sürükleme kütüphanesiyle) birlikte yapılması daha mantıklı. |
| 7 | **Ana ekrandaki istatistikler** | Ders / Sayfa / Öğreniyorum / Öğrendim | Başka bir şey görmek ister misin (bu hafta okunan sayfa, seri gün sayısı vb.)? Seri için okuma geçmişi tutmak gerekir. |

## Mobil (8. adım)

| # | Konu | Şu anki durum | Neden sana kaldı |
|---|---|---|---|
| 12 | ~~Uygulamayı telefonda çalıştırma~~ | **Çözüldü:** geliştirme derlemesi Xiaomi telefona USB ile kuruldu (MIUI'de "USB üzerinden yükle" açık olmalı). Telefon Metro'ya ve sunucuya `adb reverse tcp:8081 tcp:8081` / `tcp:8787` ile bağlanıyor. ML Kit OCR çalışıyor. | — |
| 13 | **Telefonun bilgisayardaki sunucuya erişmesi** | Sunucu sadece bu bilgisayardan erişilebilir (`localhost`). Telefon `http://<bilgisayar-ip>:8787` adresini kullanıyor (otomatik bulunuyor). | Sunucuyu yerel ağa açmak (`npx wrangler dev --ip 0.0.0.0`) aynı Wi-Fi'deki herkese açmak demek; API anahtarların o sunucuda. Ya bunu sen bilerek açarsın ya da sunucuyu Cloudflare'e yayına alırız (#9). Güvenlik denetimi bunu benim yapmamı engelledi, doğru da. |
| 14 | **Paket kimliği** | `com.notocr.app` (geçici) | Mağazaya yüklendikten sonra değiştirilemez; kendi alan adın ya da adınla bir kimlik isteyebilirsin. |
| 15 | **Mobilde PDF** | Yok (sadece web) | Telefonda PDF sayfasını görsele çevirmek ek bir yerel kütüphane gerektiriyor. Gerekli mi? |
| 17 | ~~Klasör adındaki Türkçe karakterler~~ | **Çözüldü:** klasör `ingilizce_ogrenme_programi` olarak yeniden adlandırıldı. Derleme için Android Studio'nun Java 21'i kullanılıyor. | — |
| 18 | ~~Windows 260 karakter yol sınırı~~ | **Çözüldü:** Windows'ta uzun yol desteği açıldı, SDK'daki ninja 1.13.2 ile değiştirildi (`cmake\3.22.1\bin`, eskisi `ninja-1.10.2.exe.bak`). | — |
| 16 | ~~iOS~~ | **Kapsam dışı:** sadece Android. | — |
| 19 | ~~Seslendirme servisi~~ | **Çözüldü:** Deepgram Aura-2 (`DEEPGRAM_API_KEY`); telefonda 6 parçalı diyalog beklemesiz, her karakter kendi sesiyle okundu. Gemini yedek olarak duruyor. ~1000 harf ≈ 0,03 $ (kayıt kredisinden düşer). | — |
| 20 | **Kablosuz kullanım** | Bağımsız APK'da kod telefonda; ama kelime anlamı ve seslendirme bilgisayardaki sunucuya USB (`adb reverse`) ile ulaşıyor. | Kablosuz için sunucuyu Cloudflare'e yayına almak gerekiyor (#9, hesap senin). |
| 21 | **Web'de ses önbelleği** | Telefonda üretilen sesler dosyada saklanıyor (tekrar dinlemek ücretsiz); web'de sadece sayfa açıkken bellekte. | Web'de de kalıcı olsun mu (IndexedDB)? |

## Önceki adımlardan kalanlar

| # | Konu | Durum |
|---|---|---|
| 8 | El yazısı için bulut OCR | Şimdilik yok (Tesseract). Gerekirse Gemini ücretsiz katmanı adayı. |
| 9 | Backend'i yayına alma | Cloudflare hesabı gerekiyor; şu an sadece senin bilgisayarında. |
| 10 | Kullanıcı girişi | Uygulama başkalarına açılmadan önce şart. |
| 11 | OCR ayarı (5. adım) | Basılı notlara göre ayarlandı (varsayılan Basılı, satır birleştirme, diyalog satırları korunuyor, "\|" → "I"). Gerçek bir notta hata görürsen örnek gönder. |
