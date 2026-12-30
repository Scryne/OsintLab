---
version: alpha
name: OsintLab
description: Tek analistlik istihbarat masası. Arayüz renksizdir; renk yalnızca bilginin ne kadar sağlam ve bir işin ne kadar acil olduğunu söyler.
colors:
  primary: "#eceae4"
  primary-foreground: "#121416"
  bg-base: "#0f1113"
  surface: "#15181b"
  surface-raised: "#191d20"
  well: "#0b0d0e"
  line: "#2a2f34"
  line-strong: "#6b7277"
  text-primary: "#eceae4"
  text-secondary: "#aeb2b4"
  text-tertiary: "#8d9397"
  confidence-unknown: "#5b697d"
  confidence-observed: "#3e6e93"
  confidence-reported: "#2f8fa6"
  confidence-supported: "#34a183"
  confidence-corroborated: "#c99a3e"
  confidence-high-confidence: "#e8b84b"
  confidence-contradicted: "#c4466e"
  confidence-unknown-text: "#798aa2"
  confidence-observed-text: "#558db9"
  confidence-reported-text: "#3293aa"
  confidence-supported-text: "#34a183"
  confidence-corroborated-text: "#c99a3e"
  confidence-high-confidence-text: "#e8b84b"
  confidence-contradicted-text: "#cf6788"
  priority-info: "#6b7690"
  priority-low: "#7c74c4"
  priority-medium: "#c4703e"
  priority-high: "#dd5a46"
  priority-critical: "#e23a6b"
  priority-info-text: "#9099ad"
  priority-low-text: "#9993d1"
  priority-medium-text: "#cf8b63"
  priority-high-text: "#e47d6e"
  priority-critical-text: "#ea6e92"
typography:
  display:
    fontFamily: IBM Plex Sans Condensed
    fontSize: 1.75rem
    fontWeight: 500
    lineHeight: 1.15
  figure:
    fontFamily: IBM Plex Sans Condensed
    fontSize: 2.5rem
    fontWeight: 400
    lineHeight: 1
  body:
    fontFamily: IBM Plex Sans
    fontSize: 0.875rem
    lineHeight: 1.5
  label:
    fontFamily: IBM Plex Sans Condensed
    fontSize: 0.8125rem
    fontWeight: 500
  record:
    fontFamily: IBM Plex Mono
    fontSize: 0.75rem
rounded:
  sm: 2px
  base: 3px
  overlay: 6px
spacing:
  row: 10px
  pane: 20px
  section: 32px
---

# OsintLab

## Overview

OsintLab bir gözlemi bilgiye çeviren masadır: ham metin gelir, tartılır, iddiaya dönüşür, başka
kaynaklarla doğrulanır, bir soruşturmanın dosyasına girer. Arayüzün işi bu zinciri görünür kılmak
ve zincirdeki kararı hızlandırmaktır. Kullanan tek kişidir, günde saatlerce metin okur.

Üç cümlelik özet: **arayüz renksizdir, renk veridir.** Yapı kartlardan değil **bölmelerden** kurulur.
Her kaydın nerede durduğunu **zincir**, ne kadar sağlam olduğunu **güven ekseni** söyler.

### Yön nasıl seçildi (2026-12-30)

Önceki dil (cam yüzeyli kartlar, dekoratif küre, mor vurgu, 20 satırlık menü) herhangi bir SaaS
paneline uyuyordu. Bakılan alan ürünleri: Palantir Gotham ve Blueprint (yoğun, bölmeli, koyu gri),
i2 Analyst's Notebook ve Maltego (tuval merkezli), OpenCTI ve MISP (nesne listesi + sekme),
Recorded Future (kaynak satırı ve risk gerekçesi), Hunchly ve Aleph (kanıt künyesi). Ürün modeline
karşı üç yön tartıldı:

| Yön | Güçlü yanı | Neden seçilmedi / seçildi |
|---|---|---|
| **Dosya.** Açık zemin, kâğıt, serif; her kayıt bir belge | Uzun metin okunur, bitmiş ürün hissi | Ürünün ağırlığı bitmiş rapor değil karar akışı; iki renk sistemi açık zeminde ayrımını kaybediyor; kâğıt taklidi süs |
| **Harekât odası.** Gotham türevi: tuval ortada, paneller çevrede | Graf öne çıkar | Gerçek veride iş graf çizmek değil 900 kaydı tartmak; kategorinin varsayılan görünümü |
| **Tartı masası.** Bölmeli tezgâh: solda bekleyenler, sağda kayıt ve gerekçesi; zincir gezinmenin kendisi | Karar başına maliyet düşer, her sayı gerekçesinin yanında | **Seçildi.** Yalnızca bu ürünün modelinden (gözlem → iddia → kanıt → güven) çıkabilir |

## Colors

**Arayüz renksizdir.** Düğme, seçim, bağlantı, odak halkası ve etkin menü mürekkep rengiyle
(`primary`) çizilir. Eski mor vurgu kaldırıldı: öncelik ölçeğinin `low` tonuyla aynı ailedendi ve
"etkileşimli" ile "düşük öncelik" ekranda karışıyordu. Renk ailelerinin hepsi veriye ayrılmıştır:

**Güven yelpazesi** (`confidence-*`) `knowledge_state`in karşılığıdır: soğuktan sıcağa,
`unknown → observed → reported → supported → corroborated → high-confidence`. `contradicted` rampanın
**dışındadır**, çünkü çelişki bir seviye değil kırılmadır.

**Öncelik ölçeği** (`priority-*`) mor-kırmızı ailesindedir: Gelen Kutusu, uyarı ve yıkıcı eylem.
"Ne kadar eminiz" ile "ne kadar acil" farklı sorulardır, renkleri birbirinin yerine geçmez.

Her rengin bir işaret hâli, bir de `-text` hâli vardır. Metin eşiği 4,5:1, işaret eşiği 3:1; ölçüm
zemini `surface-raised`.

## Typography

Tek aile, üç kesim: **IBM Plex Sans** okuma, **Plex Sans Condensed** başlık, etiket ve büyük sayı,
**Plex Mono** yalnızca ham kayıt (zaman damgası, kimlik, hash, adres, seçici). Mono dekoratif
kullanılmaz: gördüğün yerde "bu bir cümle değil, kayıt" demektir. Condensed, dar bölmede Türkçe uzun
sözcükleri kırmadan taşıdığı için seçildi.

Etiketler cümle düzenindedir; büyük harfli ve harf aralıklı küçük başlık yoktur (tek istisna menşe
etiketleri). En küçük metin 12 px. Sayılar her yerde `tabular-nums`.

## Layout

**Zincir gezinmedir.** Sol sütunda altı durak analistin iş sırasını izler ve birbirine ince bir
çizgiyle bağlıdır: Masa · Topla · Tart · Doğrula · Çöz · Dosyala, altta ayrı duran Araçlar. Durağın
sayfaları üst çubukta sekme olur, yani ekranda hiçbir an 20 madde yan yana durmaz; bekleyen iş
sayısı durağın yanında yazar.

| Durak | Soru | Sayfalar |
|---|---|---|
| Masa | Şimdi neye bakmalıyım? | Masa, Gelen Kutusu |
| Topla | Ne geldi, nereden? | Gözlemler, Kaynaklar, Toplayıcılar |
| Tart | Bilgiye dönüşsün mü? | Terfi Kuyruğu, Varlık Adayları, Bağ Adayları, İlişki Adayları, Olası Eşleşmeler |
| Doğrula | Ne kadar sağlam? | Doğrulama, Kanıt Kasası, Kaynak Arşivi |
| Çöz | Kim, ne, nasıl bağlı? | Varlıklar, Olaylar, Graf, Seçiciler |
| Dosyala | Soru cevaplandı mı? | Soruşturmalar |
| Araçlar | | Zenginleştirme, Araç Rehberi |

**Bölmeler, kart değil.** Karar ekranları iki bölmelidir: solda sıralı liste, sağda seçili kayıt,
gerekçesi ve eylemleri. Liste satırları ince çizgiyle ayrılır; kutu içinde kutu yoktur. Kayıt
sayfaları (varlık, olay, kaynak, iddia, soruşturma) künye başlığı + ana sütun + dar yan sütundur.
1024 px altında bölme tek sütuna iner ve kayıt listenin üstüne açılır.

Yoğunluk masa başı işine göredir: satır iç boşluğu 10 px, bölme 20 px, bölümler arası 32 px.

## Elevation & Depth

Derinlik üç düz tondur: çukur (`well`, ham metin), zemin (`bg-base`), yüzey (`surface`). Gölge
yalnızca üste binen katmanda (diyalog, açılır liste, bildirim). Cam, bulanıklık, ışıma, ızgara
deseni ve dekoratif şekil yoktur.

z-index: 10 yerel örtüşme · 20 yapışkan çubuk · 30 gezinme · 50 diyalog ve liste · 100 bildirim.

## Shapes

Köşe 3 px, üste binen katmanda 6 px. Durum etiketi hap değil dikdörtgendir. Yuvarlak yalnızca nokta
işaretleridir.

## Components

**Güven ekseni** ürünün imzasıdır: 0–1 arası çentikli cetvel, eşikler 0,45 · 0,65 · 0,85'te. İddia
eksende bir işarettir. Aynı cetvel Masa'da bütün iddiaların dağılımını, varlık sayfasında o varlığın
iddialarını, iddia sayfasında puanın hangi parçadan (kaynak 0,40 · bağımsızlık 0,25 · kanıt 0,20 ·
doğrulama 0,15) geldiğini gösterir. Tek kaynağın neden 0,40'ı geçemediği cetvelde görünür.

**Sinyal hesabı.** Kuyruktaki puan toplanan bir hesaptır: her gerekçe ağırlığıyla bir satır, altta
toplam. Puan gerekçesiz gösterilmez.

**Menşe ayrımı** (KAYNAK OLGUSU / SİSTEM ÇIKARIMI / YZ ANALİZİ / KULLANICI YORUMU) renkle değil sol
çizgi stiliyle ve ikonla yapılır: düz / kesikli / noktalı / çift.

**Güvenilmeyen içerik** (toplanan metin, üst veri, OCR) çukur zeminde durur; sistemin kendi cümlesi
hiçbir zaman çukurda yazılmaz.

**Eylemler.** Bir bölmede tek dolu düğme olur. Yıkıcı ya da geri dönüşü olmayan eylem iki adımlıdır,
onay düğmesi eylemi tekrar eder, süre sınırı yoktur, Escape vazgeçer. Geri alınabilen eylem onay
sormaz, bildirimde "Geri al" sunar.

**Durumlar.** Boş durum sonraki adımı söyler. Hata ne oldu → neden → ne yapmalı sırasını izler, ham
mesaj ikincil kalır. Yükleme iskeleti gerçek satırın biçimindedir.

**Klavye.** Karar listelerinde `j`/`k` ya da oklar gezer, `x` seçer, harf kısayolları düğmenin
üstünde yazar. `Ctrl K` ve `/` her yerden arar.

## Do's and Don'ts

- Arayüz metni `docs/Terim-Sozlugu.md`'ye bağlıdır; yeni terim önce oraya eklenir. Ekranda ham enum
  ya da yarı İngilizce metin kalmaz.
- Veri dışında renk kullanma. Yeni bir vurgu rengi ekleme.
- Durum rengini satır zeminine ya da kart kenarına yayma (2026-09-06'da denendi, geri alındı).
- Metinde ham rampa rengini kullanma, `-text` hâli vardır.
- Kart ızgarası, kutu içinde kutu, hap etiket, ışıma, emoji kullanma. İkon Lucide'dir.
- Hareket yalnızca durum değişimini anlatır (150–200 ms); `prefers-reduced-motion` hepsini kapatır.
