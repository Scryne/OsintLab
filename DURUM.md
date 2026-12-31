# DURUM — OsintLab

> Envanter, sertifika değil: ölçülen gerçek durum. Yol haritası `docs/Roadmap.md`, kararlar `docs/Final-Dokuman.md`.

**Ölçüm tarihi:** 2026-12-30 (tam denetim; önceki: 2026-11-25). Bulgular ve kararlar tek tek
`docs/denetim-2026-12-30.md`'de.

## Şu an

- **Kod:** pytest 225, ruff, `tsc`, eslint ve `next build` temiz. npm 0 açık, pip 1 (Pillow, etkilenen işlev kullanılmıyor).
- **Arayüz:** yön aşamasında: eski kimlik dosyaları kaldırıldı, üç yeni yön `docs/tasarim-2026-12-31/` altında, seçim bekliyor.
  İşlev listesi `docs/arayuz-islev-envanteri.md`. Çalışan kod hâlâ 2026-12-30 arayüzü: 26 rota × dört genişlik: taşma 0, konsol hatası 0. Ana
  akışlar kurgusal veriyle tarayıcıda uçtan uca denendi. Eski arayüzdeki hiçbir rota ve işlev kaldırılmadı.
- **Toplama:** site okuyan toplayıcı robots.txt'e uyar, kendi adıyla istek atar. IPv6 cevabı gelmeyen ağda düşen
  taramalar düzeldi (47 sn → 2 sn). Gerçek tur `data/` kopyasında koşuldu.
- **Terfi kuyruğu:** aynı haberin kayıtları gruplanır, günün kısa listesi en çok 25 haber. Eşik değişmedi, kayıt silinmez.
- **Çalışma biçimi:** `.\start.ps1` ile elle açılır. Oturum açılışındaki Windows görevi 2026-12-20'de bilerek
  kaldırıldı; tarama yalnız uygulama açıkken yapılır, açılışta kaçırılan tur koşulur.

## Bekleyen kararlar

- **The Register** robots.txt ile bütün araçlara kapalı; taraması artık her turda reddedilir. Taramayı kaldırmak ya da
  başka bir kaynakla değiştirmek kullanıcı kararı.
- **Google News RSS** robots.txt'te kapalı. Yalnız kullanıcının elle başlattığı "Haber araması" modülünde okunuyor;
  modül kalsın mı, kullanıcı kararı.

## v2 fikirleri

- Düzelen kaynak için ayrı bir bildirim yerine kaynak sağlığı paneli.
