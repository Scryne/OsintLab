---
version: alpha
name: OsintLab
description: Açık kaynaktan gelen metni kanıtlanabilir iddiaya çeviren, tek kullanıcılı analiz masası. Siyah cam, tek vurgu gümüş.
colors:
  background: "#0d0c10"
  well: "#121116"
  surface: "#1b1a20"
  surface-raised: "#24232a"
  line-strong: "#8b8995"
  foreground: "#f3f2f6"
  text-secondary: "#b8b6c1"
  text-tertiary: "#9997a3"
  karar: "#e4e5ec"
  karar-ink: "#121116"
  primary: "{colors.karar}"
  kaynak: "#f1f2f7"
  bagimsiz: "#b9bcca"
  belge: "#898da0"
  dogrulayan: "#646879"
  karsi: "#ff9f96"
typography:
  sans:
    fontFamily: Onest
  mono:
    fontFamily: JetBrains Mono
  rakam:
    fontFamily: Onest
    fontSize: 2.25rem
    fontWeight: 300
    lineHeight: 1
  xs:
    fontFamily: Onest
    fontSize: 0.8125rem
    lineHeight: 1.4
  sm:
    fontFamily: Onest
    fontSize: 0.875rem
    lineHeight: 1.45
  base:
    fontFamily: Onest
    fontSize: 0.9375rem
    lineHeight: 1.5
  lg:
    fontFamily: Onest
    fontSize: 1.0625rem
    lineHeight: 1.4
  xl:
    fontFamily: Onest
    fontSize: 1.3125rem
    lineHeight: 1.25
rounded:
  xs: 4px
  sm: 6px
  md: 10px
  lg: 12px
  xl: 14px
  2xl: 16px
components:
  button-primary:
    backgroundColor: "{colors.karar}"
    textColor: "{colors.karar-ink}"
    rounded: "{rounded.md}"
  panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.2xl}"
  secili-satir:
    backgroundColor: "{colors.surface-raised}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.lg}"
---

## Overview

OsintLab'ı tek analist saatlerce kullanır ve her ekranda aynı soruyu sorar: "Bu iddia neye dayanıyor, eksiği ne?"
Yönün adı **Gümüş cam**: siyaha yakın nötr zemin, üstten ışık alan yarı saydam paneller, tek vurgu olarak gümüş. Ürün düz
bir çalışma panelidir; üstüne benzetme (su, harita, soruşturma panosu) kurulmaz. Dikkat çeken şey sayı ve metindir.

### Referanslar

- **Baskın: Finotive.** Alınan: siyah cam, tek renkli ışıma, ince büyük rakam, üst kenarında ışık çizgisi olan kart.
- **Ayrışılan: OpenCTI** (lacivert ve camgöbeği) ile **Flowsint** (turuncu ve yeşil düğümler). Burada kategori rengi yoktur.
- **İmza: dört parçalı puan çubuğu.** Her puan, yanında neye dayandığını gösterir. Hiçbir rakip bunu listede göstermez.

## Colors

Renk tek iş yapar: uyarmak. `karsi` çelişki, karşı kanıt, yüksek öncelik ve geri dönüşsüz eylemdir; yanında her zaman
yazı durur. Başka her şey nötrdür.

Puanın dört katkısı gümüşün dört tonudur ve çubukta hep aynı sırayla dizilir. Ton tek başına anlam taşımaz; ad ve sayı
hesap tablosunda yanında yazar.

| Katkı | Token | En çok |
|---|---|---|
| Kaynağın güvenilirliği | `kaynak` | 0,40 |
| Bağımsız ikinci kaynak | `bagimsiz` | 0,25 |
| Bağlı belge | `belge` | 0,20 |
| Doğrulayan iddia | `dogrulayan` | 0,15 |

- `karar` ana eylemin gümüş dolgusudur. Bir bölmede tek bir gümüş düğme olur.
- Bilgi durumu (bildirildi, destekleniyor, doğrulandı, yüksek güven) renkle değil sayı, çubuk ve adla söylenir.

## Typography

Arayüz Onest ile, adres, özet değeri, seçici ve sorgu gibi makine metni JetBrains Mono ile yazılır. Başlıktaki sayı cümlenin
içindedir ("24 iddia ikinci bir kaynakla güçlenebilir"). Bir kartın ana sayısı `rakam` ile ince ve büyük yazılır. Eşit
genişlikli rakam yalnız alt alta hizalanan tabloda kullanılır; Onest'in eşit genişlikli "1"i cümlede açık durur.

## Layout

- Masaüstünde bütün sayfalar solda, istasyon başlıkları altında, sayaçlarıyla durur. Arama ve yardım sayfa başlığının sağındadır.
- Karar verilen ekranlar (Tart, Doğrula, Gelen Kutusu, adaylar) liste, kayıt ve sonuçtan oluşur; bölmeler ayrı kayar, karar
  düğmeleri her boyda ilk ekrandadır.
- Paneller arası boşluk 14 px, panel içi 20 px'tir.
- Aynı olguyu söyleyen iddialar tek satırda toplanır. Uzun liste yalnız görünen satırları çizer; ağ tek kaydın çevresinden açılır.
- Telefonda işlev azalmaz: sayfa adı menüdür, altta altı durak durur, kayıt tam ekran açılır, tablo satırı etiketli kayda döner.
- Toplanan ad ve adres boşluksuz uzayabilir; metin her yerde kırılır, sayfa yana kaymaz.

## Elevation & Depth

Işık yukarıdan gelir. Katlar sırayla: `well` (güvenilmeyen metin), zemin, `panel`, panelin içindeki `tas`, seçili öğe
(`secili-yuzey`). Her kat üst kenarında 1 px ışık taşır. Arka planda iki sabit, yumuşak gümüş ışık vardır; hareket etmez.

Gerçek bulanıklık (`backdrop-filter`) yalnız yapışkan çubukta ve açılan yüzeydedir. Panellere konmaz: uzun listede kaydırmayı
ağırlaştırır ve altında bulanacak bir şey yoktur.

## Shapes

Panel `2xl`, satır ve taş `lg` ile `xl`, düğme ve alan `md`, etiket `md` alır. Çubuklar tam yuvarlaktır.

## Components

- **Puan çubuğu:** tamamı 1,00'dır. Dolu kısım dört katkı, boş kısım eksiktir. Çürüten kanıtın düşürdüğü pay `karsi` ile, bağ
  kurulursa eklenecek pay kesik kenarla görünür. Geniş hâlinde 0,45, 0,65 ve 0,85 eşikleri çentiktir.
- **Dağılım:** her sütun bir puan aralığı, boyu iddia sayısıdır. Sütuna basınca o aralığın iddiaları açılır.
- **Profil:** küçük sütunların her biri bir iddiadır; 0,45'i geçen sütun parlaktır.
- **Bölünmüş çubuk:** yalnız toplamı tutan sayılar için (toplanan = iddia + bekleyen + elenen).
- **Sinyal çubuğu:** ölçeği listenin en yüksek puanıdır, çentik 0,40 eşiğidir. Güven puanıyla karışmasın diye tek parçadır.
- **Matris hücresi:** tutarlı dolu ve onay işaretli, tutarsız uyarı kenarlı ve tire, çok tutarsız dolu uyarı ve çarpı,
  tartılmadı kesikli ve boş halka.
- **Bağ dalları:** odaktaki kayıttan komşulara ince çizgi; kesik çizgi aynı varlık sayılanı söyler. En güvenilir ilişki üsttedir.
- **Menşe etiketi:** sistem çıkarımı, YZ analizi ve analist yorumu kaynak olgusundan simge, ad ve çizgi türüyle ayrılır.
- **Bildirim:** geri alınabilen her karar "Geri al" taşır; hata kendiliğinden kapanmaz.
- **Geri dönüşsüz eylem:** aynı yerde ikinci adım ister ve düğme eylemi tekrar eder ("Soruşturmayı kapat").
- **Dokunma:** kaba işaretçide düğme ve aç/kapa en az 44 px'tir.

## Do's and Don'ts

- Kategori, tür ya da marka için yeni renk ekleme.
- Anlamı yalnız tonla verme; sayı ya da yazı eşlik eder.
- Güven puanını eşik adı olmadan, eşik adını puan olmadan gösterme.
- Panelin içine ikinci bir `panel` koyma; iç kat `tas`tır.
- Terfiyi tek tuşla gönderme: `T` düğmeye götürür, karar Enter'dır.
- Listede her satıra animasyon verme. Hareket durum değişiminde ve açılan yüzeylerde olur, azaltılmış harekette durur.
