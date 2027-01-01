# DURUM — OsintLab

> Envanter, sertifika değil: ölçülen gerçek durum. Yol haritası `docs/Roadmap.md`, kararlar `docs/Final-Dokuman.md`.

**Ölçüm tarihi:** 2027-01-01 (arayüz); 2026-12-30 (tam denetim). Bulgular ve kararlar tek tek
`docs/denetim-2026-12-30.md`'de.

## Şu an

- **Kod:** pytest 235, ruff, `tsc`, eslint ve `next build` temiz. npm 0 açık, pip 1 (Pillow, etkilenen işlev kullanılmıyor).
- **Arayüz:** "Gümüş cam" yönüyle baştan yazıldı; görünüm `DESIGN.md`'de, işlevler `docs/arayuz-islev-envanteri.md`'de. Dört genişlikte
  taşma 0, konsol hatası 0; akışlar kurgusal yoğun veriyle uçtan uca denendi. Hiçbir rota ve işlev kaldırılmadı. README
  görselleri yeni arayüzden, kurgusal veriyle. Ekran onayı kullanıcıda.
- **Toplama:** site okuyan toplayıcı robots.txt'e uyar, kendi adıyla istek atar. IPv6 cevabı gelmeyen ağda düşen
  taramalar düzeldi (47 sn → 2 sn). Gerçek tur `data/` kopyasında koşuldu.
- **Terfi kuyruğu:** aynı haberin kayıtları gruplanır, günün kısa listesi en çok 25 haber. Eşik değişmedi, kayıt silinmez.
- **Çalışma biçimi:** `.\start.ps1` ile elle açılır. Oturum açılışındaki Windows görevi 2026-12-20'de bilerek
  kaldırıldı; tarama yalnız uygulama açıkken yapılır, açılışta kaçırılan tur koşulur.

## Bekleyen kararlar

- Açık karar yok. 2027-01-01'de karara bağlananlar:
  - **The Register** robots.txt ile kapalı; yerine **The Record** (`https://therecord.media/feed`) taranır. Tarama kullanıcı
    verisinde durur: eski veri klasörüyle açılan kurulumda Toplayıcılar sayfasından değiştirilir.
  - **Google News RSS** robots.txt'te kapalı; "Haber araması" artık **Bing Haberler RSS** okur, robots.txt her istekte denetlenir.

## v2 fikirleri

- Düzelen kaynak için ayrı bir bildirim yerine kaynak sağlığı paneli.
