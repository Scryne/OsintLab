---
proje: OsintLab
created: 2026-10-24
type: kullanim-rehberi
---
# Kullanım Rehberi: seçiciler, zenginleştirme ve rapor

Seçici, zenginleştirme ve rapor iş akışları, kısa ve uygulamalı. Sayfaların kendi (?) düğmesi ayrıntılı adımları
gösterir; burası hangi soruya hangi ekranla cevap verildiğinin haritası.

## Herhangi bir değer: "Bunu biliyor muyum?"

**Ctrl+K** (ya da **/**) her sayfadan açılır. Bir alan adı, IP, URL, hash, CVE, ATT&CK tekniği
(T1059), ASN (AS13335), BTC/ETH adresi ya da "enlem, boylam" yapıştır — defang'li yazım da olur
(`hxxps://evil[.]com`). İlk satır seçicinin sayfasına götürür, grafta yoksa ekler.
Değer bir seçici değilse varlık, olay, soruşturma, kaynak, seçici ve iddia metinlerinde arar.

## Seçici sayfası (`Seçiciler` → bir satır)

1. **Zenginleştirme** → "Hedefe dokunmayanların hepsini çalıştır": DNS, RDAP
   (WHOIS), sertifika şeffaflığı, Wayback, Shodan InternetDB, RIPEstat, urlscan, KEV/EPSS/NVD,
   ATT&CK, haber araması. Yavaş kaynaklar (Wayback, crt.sh) arka planda biter, kart kendiliğinden
   güncellenir.
2. **Bağlantılar** → bulunan yeni seçiciler (IP, alt alan adı, ad sunucusu, ASN...) ilişkisine göre
   gruplu ve iki adımlık grafta. Tıkla, devam et.
3. **Görüldüğü yerler** → bu değerin hangi kaynakta, hangi cümlede geçtiği; kaç farklı yayıncı.
4. **Dış araçlar** → 100'ü aşkın araçta (VirusTotal, Shodan, Censys, urlscan, OTX...) değerle hazır
   bağlantı + arama operatörü tarifleri. OsintLab bu servislere istek atmaz; tarayıcında açılır.
5. **Varlıklar** → "bu altyapı şu kuruma ait" iddiası. Sistem kendisi kurmaz.
6. **İzle** → günde bir yeniden sorgulanır; yeni alt alan adı, DNS/kayıt değişikliği, yeni
   port, KEV'e giriş, yaptırım listesine giriş Gelen Kutusu'na düşer.

Bir zenginleştirme sonucunu iddiaya çevirmek: koşunun altında **Gözleme çevir** → Terfi Kuyruğu.

## Gerçekte sömürülen açıklar

Masa'daki **Metinlerde geçen, sömürülen açıklar** paneli: topladığın metinlerde
geçen ve CISA KEV'e göre gerçekte sömürülen CVE'ler; fidye yazılımında kullanılanlar önce, sonra
EPSS. Seçiciler sayfasında "Yalnız sömürüldüğü bilinen açıklar" süzgeci aynı listeyi verir. Yeni gelen
CVE'ler için: Seçiciler → CVE türü → "Bütün CVE kayıtlarını şuna sor" → CISA KEV (yerel, saniyeler).

## Bir iddiayı doğrulamak

İddia sayfası (`/claims/view`, aramadan ya da seçici sayfasından) → **Bunu başka kim
söylüyor?** → haber araması. Bağımsız bir yayıncının haberini **Gözlem** düğmesiyle ekle; Terfi
Kuyruğu ve Doğrulama ekranı onu bu iddianın olası doğrulayıcısı olarak önerir. İddia sayfası
ayrıca NATO/Admiralty kodunu (ör. **B2**: genellikle güvenilir kaynak, muhtemelen doğru bilgi)
gösterir.

## Kurum araştırması (varlık sayfası → "Altyapı ve zenginleştirme")

Wikidata (resmi site, ülke, ana kurum, LEI), GLEIF (tüzel kişi kaydı), OFAC yaptırım taraması
ve haber araması. **Ad eşleşmesi kimlik değildir** — yaptırım eşleşmesini doğrulamadan iddia
etme (ör. "Astra" AI modeli İran yaptırım listesindeki "ASTRA" ile ad olarak eşleşiyor).
Wikidata'nın önerdiği resmi siteyi tek tıkla seçici olarak ekleyip bağlayabilirsin.

## Görsel doğrulama (Kanıt Kasası → görsel → "Görsel analizi")

Kamera, çekim zamanı, GPS (→ otomatik koordinat seçicisi), düzenleme yazılımı izi, içerik kimlik
bilgisi (C2PA), dosyanın kendi beyan ettiği AI üretimi, algısal hash (aynı görselin yeniden
kodlanmış kopyalarını bulur), görseldeki yazının OCR'ı. Metadata yoksa bu bir şey kanıtlamaz —
sosyal medya yüklemede siler. Ters görsel arama için dosyayı indirip seçtiğin servise yükle.

**Kronolokasyon** (Araç Rehberi → Gölgeden saat): konum + tarih ver, fotoğraftaki dik bir
nesnenin gölge yönünü ve/veya boy oranını gir → o gün bu gölgenin oluştuğu saatler (UTC).

## Telegram kanalı izlemek

Toplayıcılar → mod "Telegram kanalı" → `@kanal`. İzin listesinde `t.me` olmalı. Yalnızca herkese
açık önizlemesi olan kanallar (son ~20 mesaj); zamanlanmış taramaya da alınabilir.

## Analiz ve rapor (soruşturma sayfası)

- **ACH matrisi** (en az iki hipotez + kanıt varken): kanıt × hipotez; en olası hipotez en az
  tutarsız olandır. Boş hücre "tartılmadı" demek; hücreye tıklayarak duruşu belirle.
- **Rapor**: TLP etiketini seç → "Raporu aç" (tarayıcıdan PDF'e yazdırılır) ya da Markdown
  indir. Rapor deterministik: yorum yalnızca senin Analiz/Sonuç metnindir; her bulguda güven
  dökümü, Admiralty kodu, kaynak, arşiv hash'i, seçiciler ve zenginleştirme özetleri.

## OPSEC

- **Pasif** modüller üçüncü taraf veritabanına sorar, hedefe dokunmaz — ama sorgu o servise
  ilgini gösterir. **Yerel** modüller (KEV, ATT&CK, OFAC) hiçbir yere sormaz. **Aktif** modül
  (HTTP parmak izi) hedefin sunucusuna istek atar: varsayılan kapalı, her seferinde onay ister.
- Aynı soru önbellek süresi içinde tekrar sorulmaz; "Yeniden sor" bilinçli bir karardır.
- Zenginleştirme sayfasından her modülü tek tek kapatabilirsin; her koşunun ham yanıtı SHA-256
  ile saklanır ve "Son sorgular" listesi neyin nereye ne zaman sorulduğunun kaydıdır.
