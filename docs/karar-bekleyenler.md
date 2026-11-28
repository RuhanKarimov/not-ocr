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
| 16 | **iOS** | Kod iOS'a uygun ama derleme için Mac ya da EAS (Expo bulut derleme) hesabı gerekiyor | Hesap ve maliyet kararı senin. |

## Önceki adımlardan kalanlar

| # | Konu | Durum |
|---|---|---|
| 8 | El yazısı için bulut OCR | Şimdilik yok (Tesseract). Gerekirse Gemini ücretsiz katmanı adayı. |
| 9 | Backend'i yayına alma | Cloudflare hesabı gerekiyor; şu an sadece senin bilgisayarında. |
| 10 | Kullanıcı girişi | Uygulama başkalarına açılmadan önce şart. |
| 11 | Gerçek telefon fotoğraflarıyla OCR ayarı (5. adım) | Örnek fotoğraf bekleniyor. |
