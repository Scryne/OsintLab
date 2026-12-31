---
version: alpha
name: OsintLab
description: Kaynaktan soruşturmaya giden iddia zincirini bir su havzası gibi gösteren tek kullanıcılı analiz masası.
colors:
  kaynak: "#4a9ee6"
  bagimsiz: "#3fa866"
  belge: "#c98316"
  dogrulayan: "#d470b8"
  karsi: "#ff9d8f"
  yatak: "#7fb0ad"
  karar: "#f7f3d6"
  karar-ink: "#12313a"
  primary: "{colors.karar}"
  background: "#0d3138"
  well: "#0c2d34"
  surface: "#174852"
  surface-raised: "#1f5662"
  line-strong: "#84aaa9"
  foreground: "#f1f5ef"
  text-secondary: "#c3d5d2"
  text-tertiary: "#a9c1be"
typography:
  sans:
    fontFamily: Spline Sans
  mono:
    fontFamily: Spline Sans Mono
  xs:
    fontFamily: Spline Sans
    fontSize: 0.8125rem
    lineHeight: 1.4
  sm:
    fontFamily: Spline Sans
    fontSize: 0.875rem
    lineHeight: 1.45
  base:
    fontFamily: Spline Sans
    fontSize: 0.9375rem
    lineHeight: 1.5
  lg:
    fontFamily: Spline Sans
    fontSize: 1.0625rem
    lineHeight: 1.4
  xl:
    fontFamily: Spline Sans
    fontSize: 1.375rem
    lineHeight: 1.25
rounded:
  xs: 4px
  sm: 6px
  md: 10px
  lg: 12px
  xl: 16px
  2xl: 22px
components:
  button-primary:
    backgroundColor: "{colors.karar}"
    textColor: "{colors.karar-ink}"
    rounded: "{rounded.md}"
  secili-satir:
    backgroundColor: "{colors.karar}"
    textColor: "{colors.karar-ink}"
    rounded: "{rounded.lg}"
  panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.2xl}"
---

## Overview

OsintLab açık kaynaklardan gelen metni kanıtlanabilir iddiaya çeviren, tek analistin saatlerce baktığı bir masadır.
Yönün adı **Havza**: kaynaklar yukarıda, iddialar aşağıda; güven, kaynaktan akan ve bir savakta biriken sudur.
Analist her ekranda aynı soruyu sorar: "Bu iddia neye dayanıyor, eksiği ne?" Cevap savağın dolusu ve boşudur.

Bir ekran bu soruya cevap vermiyorsa havza süsü almaz; tablo ya da form olarak kalır.

## Colors

Beş dolgu, puanın dört katkısını ve eksiğini söyler. Her ekranda aynı anlamı taşırlar ve başka hiçbir şey için kullanılmazlar.
Her dolgunun renkten bağımsız bir dokusu vardır; renk körü kullanıcı ve siyah beyaz çıktı dokuyu okur.

| Anlam | Token | Doku | Puandaki yeri |
|---|---|---|---|
| Kaynağın güvenilirliği | `kaynak` | düz | 0,40 |
| Bağımsız ikinci kaynak | `bagimsiz` | iki şerit | 0,25 |
| Bağlı belge | `belge` | nokta | 0,20 |
| Doğrulayan iddia | `dogrulayan` | dik çentik | 0,15 |
| Eksik | saydam | çapraz tarama | kalan |

- `karsi` karşı kanıt, çelişki, acil bildirim ve geri dönüşsüz eylemdir; yanında her zaman yazı durur.
- `karar` kullanıcının seçimi ve kararıdır: seçili satır, ana düğme, bulunulan sayfa. Bir ekranda tek bir krem eylem olur.
- `yatak` anlam taşımayan akıştır: ilişki kolları, ilerleme çubuğu.
- Bilgi durumu (bildirildi, destekleniyor, doğrulandı, yüksek güven) renkle değil sayı ve adla söylenir.
- Dolgular ilk göründükleri ekranda, grafiğin hemen altında açıklanır; ayrı bir açıklama sayfası yoktur.

## Typography

Tek aile: Spline Sans. Adres, özet değeri, seçici ve sorgu gibi makine metni Spline Sans Mono ile yazılır.
Sayfa başlığı durumu söyleyen bir cümledir ("20 iddia ikinci bir kaynakla güçlenebilir"), bölüm adı değildir.
Puanlar ve sayaçlar eşit genişlikte rakamla yazılır; tabloda sağa yaslanır.

## Layout

- Karar verilen ekranlar (Tart, Doğrula, Gelen Kutusu, adaylar) üç duraklıdır: liste, kayıt, sonuç. Göz soldan sağa kesintisiz
  gider; seçili satırdan kayda, kayıttan yeni iddianın savağına kol akar.
- Karar düğmeleri her boyda ilk ekrandadır. Panel kayar, eylem çubuğu yerinde kalır.
- Yan sütun sığmadığında okunacak metin seçim alanlarının önüne geçer.
- Çok kayıt bir düğüme dönüşmez: aynı olguyu söyleyen iddialar tek satırda toplanır, seçilmeyen kollar söner, uzun liste
  ekranda görünen satırları çizer, ağ tek kaydın çevresinden açılır.
- Telefonda çizim sadeleşir, işlev azalmaz: sayfa adı menüdür, altta altı durak durur, kayıt tam ekran açılır, tablo satırı
  etiketli kayda döner.
- Toplanan ad ve adres boşluksuz uzayabilir; metin her yerde kırılır, sayfa yana kaymaz.

## Elevation & Depth

Işık yukarıdan gelir. Dört kat vardır: `well` (güvenilmeyen metin ve yazı alanı, içe gölgeli), zemin, `surface` panel (üst
kenarında ışık, altında yumuşak gölge) ve panelin içindeki açık taş. Krem öğe en üsttedir. Bulanık cam ve renkli parıltı yoktur.
Katlar boşluk ve zeminle ayrılır; ince çizgi yalnız aynı listenin satırları arasında kullanılır.

## Shapes

Savağın köşesi `xs`'tir: ölçü aleti gibi okunur. Düğme ve alan `md`, satır ve taş `lg`–`xl`, panel `2xl` alır.

## Components

- **Savak:** üstten dolar ve katkıları hep aynı sırayla dizer. Dikeyi listede ve kayıtta, yatayı başlık altında durur. Üzerindeki
  çentikler 0,45, 0,65 ve 0,85 eşikleridir. Puan 0,00 ise boş taranır, saklanmaz.
- **Kol:** kalınlığı gerçek bir sayıdır (katkı ya da ilişki güveni). Noktalı kol sistemin önerisi, dolu kol kurulmuş bağdır.
  Sayısı olmayan bağ kalınlıkla abartılmaz.
- **Profil:** her sütun bir iddiadır; liste satırında bir varlığın ya da kaynağın ne kadar dayanıklı olduğu gözle bulunur.
- **Süzülme:** yalnız toplamı tutan sayılar akar (toplanan = iddia + bekleyen + elenen). Birbirine akmayan sayı kolun dışında durur.
- **Sinyal çubuğu:** ölçeği listenin en yüksek puanıdır, çentik 0,40 eşiğinin o ölçekteki yeridir.
- **Matris hücresi:** tutarlı dolu ve onay işaretli, tutarsız taralı ve tire, çok tutarsız dolu mercan ve çarpı, tartılmadı kesikli ve
  boş halka. En az tutarsız sütun yüzeyle öne çıkar; dayanak renkleri burada kullanılmaz.
- **Kaydırılan liste:** kenarı solar ve kalan sayıyı söyleyen bir düğmeyle biter.
- **Dokunma:** kaba işaretçide düğme ve aç/kapa en az 44 px'tir.
- **Menşe etiketi:** sistem çıkarımı, YZ analizi ve analist yorumu kaynak olgusundan simge, ad ve çizgi türüyle ayrılır.
- **Bildirim:** geri alınabilen her karar "Geri al" taşır; hata kendiliğinden kapanmaz.
- **Geri dönüşsüz eylem:** aynı yerde ikinci adım ister ve düğme eylemi tekrar eder ("Soruşturmayı kapat").

## Do's and Don'ts

- Beş dolgu rengini durum, kategori, marka ya da süs için kullanma.
- Anlamı yalnız renkle verme; doku, sayı ya da yazı eşlik eder.
- Terfiyi tek tuşla gönderme: `T` düğmeye götürür, karar Enter'dır.
- Güven puanını eşik adı olmadan, eşik adını puan olmadan gösterme.
- Listede her satıra animasyon verme; hareket yalnız durum değişiminde ve açılan yüzeylerde olur, azaltılmış harekette durur.
