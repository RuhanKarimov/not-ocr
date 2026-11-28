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

## Önceki adımlardan kalanlar

| # | Konu | Durum |
|---|---|---|
| 8 | El yazısı için bulut OCR | Şimdilik yok (Tesseract). Gerekirse Gemini ücretsiz katmanı adayı. |
| 9 | Backend'i yayına alma | Cloudflare hesabı gerekiyor; şu an sadece senin bilgisayarında. |
| 10 | Kullanıcı girişi | Uygulama başkalarına açılmadan önce şart. |
| 11 | Gerçek telefon fotoğraflarıyla OCR ayarı (5. adım) | Örnek fotoğraf bekleniyor. |
