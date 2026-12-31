# Arayüz işlev envanteri

2026-12-31'de `frontend/src` okunarak çıkarıldı. Yeni arayüz bu listenin tamamını taşır; görünüm serbesttir, işlev değildir.
Değişmeyen kural: işlev kaldırılmaz. Bir işlem yer değiştirirse buradaki satırı da güncellenir.

## Kabuk

| Parça | İşlem ve durum |
|---|---|
| Gezinme | Masa · Topla · Tart · Doğrula · Çöz · Dosyala · Araçlar; tek tanım `lib/nav.ts` |
| Canlı sayaç | Gelen kutusu 30 sn'de bir (en yüksek öncelikle), kuyruk 60 sn'de bir |
| Sistem durumu | "Yerelde çalışıyor" / "Backend yanıt vermiyor" |
| Yardım | Rotaya göre adımlar ve uyarılar (`lib/page-help.ts`) |
| Mobil | Sayfa adı menüdür (bütün sayfalar), altta altı durak; Esc kapatır; içeriğe atla bağlantısı; sayfa başlığı; bulunamadı sayfası |
| Komut paleti | Ctrl/⌘K aç-kapa, `/` aç, ↑ ↓ Enter Esc; kayıt araması, sayfa adları, seçici tanıma ("Çapraz sorgula": yoksa ekler ve açar), erken Enter cevabı bekler |

**Ortak durumlar:** iskelet; hata (404, 409, 422, bağlantı yok; nedeni ve yeniden dene); sonraki adımı söyleyen boş durum; bildirim
(hata kalır, tekrar sayılır, Geri al, üzerindeyken bekler); geri dönüşsüz işte onay; ham metinde talimat (prompt injection) uyarısı;
"güvenilmeyen metin" bloğu.

**Ortak tuşlar (liste ekranları):** J/K ya da ↑ ↓. Yazı alanında, diyalogda ve Ctrl/Alt/⌘ basılıyken devre dışı.

**Menşe sınıfları:** kaynak olgusu, sistem çıkarımı, YZ analizi, kullanıcı yorumu. Birbirinden ayırt edilmek zorunda.

## Masa ve gelen kutusu

| Rota | İşlem ve durum | Tuş |
|---|---|---|
| `/` | Durum cümlesi; toplanan gözlem → iddiaya dönüştü/bekliyor/elendi (süzülmüş listeye bağlı); geçerli ve çelişkili iddia, varlık ve olay, açık soruşturma sayıları; varlık/olay araması üstteki tek aramada (`Ctrl K`); güven dağılımı; kısa liste (6); öncelikli gelen kutusu (5); sömürülen açıklar (KEV, EPSS, fidye); son 8 değişiklik | `Ctrl K`, `/` |
| `/inbox` | Yeni/Tümü; en düşük öncelik eşiği (sunucuda saklı); 30 sn yenileme; onayla, araştır (soruşturma açar, hedefi kapsama ekler, oraya gider), takip et, reddet, yok say; Geri al; ayrıntıda hedef, hata nedeni, eşleşen varlıklar, açık gözlemler, değişiklikler; `?id=` | O A T R Y |

Gelen kutusu türleri: yeni olay, yeni ilişki, önemli değişiklik, soruşturma güncellemesi, çelişki, güven değişti, yeni gözlem, tarama
durumu, seçici uyarısı, seçici değişikliği.

## Topla

| Rota | İşlem ve durum |
|---|---|
| `/observations` | Tümü/Bekliyor/İddiaya dönüştü/Elendi; sunucu araması; 50'şer, en çok 500; `?ids=`, `?durum=`; satırda sinyal ya da iddianın puanı; yeni gözlem (metin, adres); tam terfi formu (kaynak; varlık, olay ya da hiçbiri; destekleyen ve çürüten kanıt; doğruladığı, çeliştiği, yerini aldığı iddia); kuyruğa geri al; iddiayı aç; OCR ve belge sayfası işareti; eleme tarihi ve nedeni |
| `/sources` | Arama; türetme sına; yeni kaynak; tablo (tarama, güvenilirlik, iddia) |
| `/sources/[id]` | İzle; iddialar ve dağılım; taramalar; künye; türeme zinciri (gerekçeyle kur, kaldır); bağımsız kök |
| `/collectors` | Tarama kur (kaynak, adres, RSS/web/Telegram, 30 dk ile günde bir arası, sınır, gün, izle); şimdi tara; duraklat/sürdür; kaldır; son ve sonraki tur, hata, art arda başarısızlık; tek seferlik çekim ve sonucu; izinli adres ekle/çıkar (Geri al) |

## Tart

| Rota | İşlem ve durum | Tuş |
|---|---|---|
| `/observations/queue` | Kısa liste/Eşik üstü/Eşik altı/Tümü; metin araması; siteye göre süz; haberleri topla; çoklu seçim, tümünü seç; toplu eleme (nedenli), Geri al, son elemeyi geri al; toplu terfi (kayıt başına öneri ya da hepsine aynı; varlıksızı atla; önizleme, engellenenler, sonuç); 100'erli dilim; kuyruk sağlığı. Ayrıntı: kaynak bağlantısı, belge sayfası, tarih, OCR, önceki karar, haberin diğer kopyaları, sinyal hesabı, ham metin. Hızlı terfi: kaynak ve varlık önerisi (gerekçeli), yerinde kaynak açma, varlıksız uyarısı, tam form; sonuçta puan, tek kaynak notu, neden önemli, sıradaki kayıt, iddiayı aç | J K X E; T yalnız düğmeye götürür |
| `/entities/candidates` | Bekleyen/Varlık oldu/Elendi; ad ve tür formu; listeye geri al; geçtiği yerler işaretli | X E V |
| `/claims/mentions` | İddiaya göre gruplu; ara; seç; bağla; reddet; Geri al | B R |
| `/entities/relations` | Tür, yönü çevir, toplu tür; ilgisiz (Geri al); ortak olay ve iddialar; grafta gör | X I B |
| `/entities/same-as` | İki kaydın iddia sayısı ve profili yan yana; aynı varlık (onaylı), farklı | |

Terfi geri alınamaz; tek tuşla gönderilmez.

## Doğrula

| Rota | İşlem ve durum | Tuş |
|---|---|---|
| `/claims/view?id=` | Metin; güven; puan hesabı (dört parça: değer, ağırlık, katkı; "bağımsız sayılmadı" dahil doğrulayanlar; sayılan kanıt); neden önemli; haber araması; kanıt bağla (destekler/çürütür); künye (kaynak, hakkında, NATO kodu, geçerlilik); arşiv durumu, kopya, SHA-256; geçen varlıklar; seçiciler; yerine geçildi uyarısı | |
| `/corroboration` | İddia çiftleri/Bekleyen gözlemler/Bağımsız olmayanlar; önce → sonra puan; toplu bağla; çelişiyorlar (onaylı); yinelemeyi kapat; terfi ettir ve doğrulayan olarak bağla; gerekçe ve nadir ortak terimler; sonuç. Türler: bağımsız doğrulama, türetme şüphesi, ortak kök, aynı kaynaktan yineleme | X D |
| `/evidence` | Yükle (50 MB); ara; `?id=`; işlenirken 1,5 sn yoklama; indir; metni aç; OCR; yeniden dene; sayfa aralığı → gözlem; iddiaya bağla; belge parmak izi → varlık; görüntü incelemesi (EXIF, GPS → güneş, özet değerleri, benzerler, ters arama). Durumlar: sayfa ilerlemesi, OCR %, taranmış, parolalı, bozuk, başarısız, dosya yok | |
| `/archive` | Hepsi/Yerinde/Değişmiş/Erişilemedi/Bakılmadı; eksik kopyaları al; seçiliyi ya da görüneni denetle; metin, SHA-256, eşleşme %, "puana giriyor"; daha fazla | |

## Çöz

| Rota | İşlem ve durum |
|---|---|
| `/entities` | Arama; tür süzgeci; tablo (iddia, en iyi güven, tarih); yeni varlık |
| `/entities/[id]` | Diğer adlar; izle; dağılım. Sekmeler: İddialar (yeni, var olanı bağla, çelişki kur, yerine geçme), Zaman çizelgesi (durum süzgeci), Adının geçtiği, İlişkiler (güvenle ekle, kaldır, gerekçeli adaylar), Altyapı ve zenginleştirme. Yanda olaylar, soruşturmalar, aynı varlık (öner, onayla, farklı, elle), kayıt |
| `/events`, `/events/[id]` | Olaylar/Olay adayları (iddia seç, başlık, tür, gün → olayı kur); arama; yeni olay. Ayrıntı: düzenle; en iyi iddiadan gelen güven; iddia ekle/bağla/çıkar; rolüyle varlık; kaynak; soruşturmalar; tarihler |
| `/graph` | Bağı olanlar/Hepsi; varlık ve olay düğümleri; ilişki, olaya karışma, aynı varlık bağları; komşu vurgusu ve ilişki adı; sürükle, kaydır, yakınlaş, sıfırla; Tab + Enter/Boşluk; altında bağ listesi; ilişki adaylarına bağlantı. İki görünüm: **Tek kayıt** (seçilen kaydın çevresi, komşuya basınca odak geçer, arama) ve **Bütün ağ** (yukarıdaki işlemlerin hepsi) |
| `/selectors` | Yapıştır-tanı-ekle-aç; metinden çıkar; metinleri yeniden tara; tür, arama, sıralama, yalnız KEV, yok sayılanlar; bir türü toplu zenginleştir (başlat, iptal, ilerleme); dışa aktar (STIX 2.1 dahil) |
| `/selectors/view?id=` | Kopyala; not; izle (ilk tur taban); yanlış eşleşme çıkar/geri al. Sekmeler: Zenginleştirme, Bağlantılar (graf, birlikte geçenler), Görüldüğü yerler, Dış araçlar (hazır sorgular), Varlıklar (bağla/kaldır); koordinatta gölgeden saat |

## Dosyala

| Rota | İşlem ve durum |
|---|---|
| `/investigations` | Açıklar önce, son güncelleme sırası; 6'dan çoksa arama; yeni soruşturma |
| `/investigations/[id]` | Açık → Sürüyor → (Duraklatıldı) → Sonuçlandı → Kapatıldı/Arşivlendi (son ikisi kesin, onaylı; kapatmak için sonuç gerekir; sonra salt okunur). On adım: soru, kapsam, kaynaklar, gözlemler, iddialar, kanıtlar, hipotezler, analiz, bulgular, sonuç. Hipotez durumu (önerildi, destekleniyor, zayıfladı, çürütüldü, belirsiz) ve kanıt duruşu; ACH matrisi (tartılmadı → tutarlı → tutarsız → çok tutarsız; en az tutarsız öne geçer; ayırt etmeyen kanıt); analiz ve sonuç metni; bulgu ve kapsam ekle/çıkar; kaynak → olgu → hipotez akışı (aynı olguyu söyleyen iddialar tek satır, duruma göre süzgeç) ve kapsamın ağı; rapor (TLP CLEAR/GREEN/AMBER/AMBER+STRICT/RED; HTML ya da Markdown) |

## Araçlar

| Rota | İşlem ve durum |
|---|---|
| Zenginleştirme paneli | Tüm pasifleri çalıştır; çalıştır/yeniden sor; aktif sorgu onay ister; 2 sn yoklama; önbellek cevabı; çapraz geçiş; ham kayıt ve bütünlük; gözleme çevir |
| `/enrichment` | Modül aç/kapa; OPSEC sınıfı; sunucular; önbellek; varlıklarda toplu; yerel veri kümesi indir/yenile; son 60 sorgu |
| `/tools` | Sorgu kurucu (9 alan, kopyala, 4 motor); güneş/gölge (konum, saat bulma); katalog (713 araç; arama, kategori, paylaşan, ücret/hesap) |

## Güven hesabı (ekranda gösterilmek zorunda)

`0,40 × kaynak güvenilirliği + 0,25 × bağımsız kök / 2 + 0,20 × kanıt / 3 + 0,15 × doğrulayan iddia / 3`; her terim 1'de durur. Çürüten
her kanıt sonucu %30 düşürür (en çok %90). Eşikler: 0,45 destekleniyor, 0,65 doğrulandı, 0,85 yüksek güven. İddialar arası çözülmemiş
çelişki yalnız durumu "Çelişkili" yapar, puanı değiştirmez.
