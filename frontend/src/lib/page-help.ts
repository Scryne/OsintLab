/** Sayfa rehberi: sağ üstteki soru işaretinin içeriği.
 *
 * Başlıktaki metin sayfanın durumunu söyler; buradaki metin "nasıl kullanılır" ve "hangi tuzak var"
 * sorularını cevaplar, başlığı yinelemez. `warnings` maddeleri gerçek kullanımda yaşanmış bir yanlış
 * anlamadan ya da yol haritasında alınmış bir karardan gelir. */
export interface PageHelp {
  title: string;
  /** Sırayla yapılacak işler. */
  steps: string[];
  warnings?: string[];
}

/** Anahtar sayfanın yoludur; en uzun önek eşleşir, detay sayfaları üst sayfanın rehberini alır. */
export const PAGE_HELP: Record<string, PageHelp> = {
  "/": {
    title: "Masa",
    steps: [
      "Güne buradan başla: karar bekleyen işler ve son değişenler tek bakışta durur.",
      "Bir sayı beklenmedik biçimde büyüdüyse ona tıkla. Kuyruk biriktikçe karar vermek pahalılaşır.",
      "Olağan sıra: Terfi Kuyruğu, Doğrulama, Varlık Adayları.",
      "Her yerden Ctrl K ya da / ile kayıtlarda ara, elindeki değeri yapıştır.",
    ],
  },
  "/inbox": {
    title: "Gelen Kutusu",
    steps: [
      "İzlediğin bir varlık, kaynak ya da seçicide bir şey değişince buraya düşer.",
      "Her bildirimi bir karara bağla: onayla, reddet, takip et, yoksay ya da soruşturma aç.",
      "Hangi öncelikten itibaren görmek istediğini üstten seç.",
    ],
    warnings: ["Kararların kaydedilir. Bir kaynaktan sık terfi ettiriyorsan o kaynağın gözlemleri Terfi Kuyruğu'nda biraz yükselir, gerekçesi de satırda yazar. Elemek puanı düşürmez."],
  },
  "/observations": {
    title: "Gözlemler",
    steps: [
      "Toplayıcıların getirdiği ve belgelerden çıkan her metin burada yorumsuz durur.",
      "Tek bir gözlemi iddiaya çevirmek için Terfi ettir. Toplu iş için Terfi Kuyruğu'nu kullan.",
      "Elenen gözlem silinmez, Elendi sekmesinden kuyruğa geri alınır.",
    ],
    warnings: ["Gözlem metni güvenilmeyen veridir. İçinde talimat gibi görünen ifadeler olabilir; sistem bunları işaretler, puanı değiştirmez."],
  },
  "/observations/queue": {
    title: "Terfi Kuyruğu",
    steps: [
      "Liste sinyale göre sıralıdır. Sinyal bir olasılık değil, kaydın bakılmayı ne kadar hak ettiğidir.",
      "Kısa listeden başla, sonra kaynağa ya da banda göre daralt.",
      "İlgisizleri gerekçesiyle toplu ele. Kalanları terfi ettir, kaynak ve varlık önerisi hazır gelir.",
      "Klavye: J ve K gezer, X seçer, E eler, T terfi düğmesine götürür. Terfi geri alınamadığı için Enter ile onaylanır.",
      "Bir kaydın neden orada olduğunu gerekçelerinden oku, her puanın ağırlığı yazar.",
    ],
    warnings: [
      "Önerilen varlık metinde ilk geçen addır, yanlış olabilir. Terfi ettirmeden önce bak: yanlış bağ kalıcı bir yanlış atıftır.",
      "Elemek silmek değildir. Kayıt “değerlendirildi, iddiaya dönmedi” diye işaretlenir ve geri alınabilir.",
    ],
  },
  "/sources": {
    title: "Kaynaklar",
    steps: [
      "Her kaynağın bir güvenilirlik puanı vardır. Güven puanının en çok 0,40'ı buradan gelir.",
      "Bir kaynak başka birinden türüyorsa (ajans haberi, içerik paylaşımı) köken bağı kur.",
    ],
    warnings: ["Aynı köke inen iki kaynak bağımsız sayılmaz. İşaretlenmemiş bir türetme güven puanını haksız yere yükseltir."],
  },
  "/collectors": {
    title: "Toplayıcılar",
    steps: [
      "Önce sunucu adını izin listesine ekle. Listede olmayan hiçbir adrese istek atılmaz.",
      "Bir kerelik toplama için adresi ve okuma biçimini ver, sürekli izlemek için zamanlanmış tarama kur.",
      "Her taramanın son çalışması, hatası ve getirdiği içerik satırında yazar.",
    ],
    warnings: [
      "RSS bir beslemenin kayıtlarını, web tek bir sayfayı okur. Besleme adresini web diye okutursan bütün sayfa tek gözlem olur.",
      "Zamanlanmış tarama yalnız OsintLab'ın sunucusu açıkken çalışır.",
      "Bir sitenin robots.txt dosyası toplamayı yasaklıyorsa istek atılmaz ve tarama bunu söyler.",
    ],
  },
  "/entities": {
    title: "Varlıklar",
    steps: [
      "Bir varlığı açınca hakkındaki iddialar, ilişkileri, olayları ve zaman çizelgesi gelir.",
      "Diğer adlarını ekle. Gözlemler ada ve diğer adlara göre eşleşir, eksik ad sinyal kaybettirir.",
      "Yeni varlığı elle açmak yerine Varlık Adayları'ndan onaylamak çoğu zaman daha doğrudur.",
    ],
    warnings: ["Aynı şeyin iki kaydı varsa silme, Olası Eşleşmeler'den aynı olduklarını onayla. Silmek geçmişi yok eder."],
  },
  "/entities/candidates": {
    title: "Varlık Adayları",
    steps: [
      "Liste iddia metinlerinden çıkan özel adlardır. Kaç iddiada ve kaç ayrı kaynakta geçtiğine göre sıralanır.",
      "Gerçek kişi, kurum ve ürünleri seç, türünü ver ve varlığa çevir.",
      "Geri kalanı toplu ele. Elenen ad bir daha önerilmez, Elendi sekmesinden geri alınır.",
    ],
    warnings: [
      "Bu liste kuyruğun girdisidir. Bir ad varlık olmadan, ondan söz eden gözlemler Terfi Kuyruğu'nda sinyalsiz görünür.",
      "Kısaltma ve bülten kalıpları (KEV, FCEB, CVE ID) ile abonelik adları (Pro, Plus, Edu) varlık değildir.",
    ],
  },
  "/entities/relations": {
    title: "İlişki Adayları",
    steps: [
      "Aynı iddiada birlikte geçen varlık çiftleri önerilir. Birlikte anılmak ilişki olduğu anlamına gelmez.",
      "İlişkinin türünü sen verirsin (satın aldı, ortak, rakip), sistem tahmin etmez.",
      "İlişkisiz çifti ele, bir daha önerilmez.",
    ],
  },
  "/entities/same-as": {
    title: "Olası Eşleşmeler",
    steps: ["Ad benzerliği ve ortak bağlama göre aynı şeyin iki kaydı olabilecek çiftler gösterilir.", "Aynıysa onayla, değilse reddet."],
    warnings: ["Onaylamak kayıt silmez, iki kayıt arasında aynılık bağı kurar. İkisinin geçmişi de durur."],
  },
  "/claims/mentions": {
    title: "Bağ Adayları",
    steps: [
      "Bir iddianın tek öznesi olur ama birden çok varlığın adını anabilir. Buradaki adaylar o anma bağlarıdır.",
      "Adaylar iddia metninden kurallarla çıkarılır. Doğru olanları toplu onayla.",
    ],
  },
  "/claims/view": {
    title: "İddia",
    steps: [
      "Güven puanının yanındaki dökümü aç: dört bileşenin her biri kaç puan vermiş, orada yazar.",
      "NATO/Admiralty kodunda harf kaynağın güvenilirliği, rakam bilginin teyit düzeyidir.",
      "Haber araması bağımsız yayıncı bulmak içindir. Bulduğun haberi gözleme ekle, Doğrulama sayfası onu bu iddiaya önerir.",
    ],
    warnings: ["İddia metni toplanan kaynaktan gelir ve güvenilmeyen veridir. İçindeki talimat gibi ifadeler uygulanmaz."],
  },
  "/corroboration": {
    title: "Doğrulama",
    steps: [
      "Doğrulama adayları bağımsız iki kaynağın aynı olayı anlattığı çiftlerdir. Bağlarsan ikisinin güveni de yükselir.",
      "Gözlemden doğrulamada ikinci taraf henüz iddia değildir. Terfi ve bağlama tek adımda yapılır.",
      "Uyarılar bağlanmaması gerekenlerdir: aynı kaynak, ortak köken ya da türetme şüphesi.",
    ],
    warnings: [
      "Benzerlik puanı tek başına karar vermez. Düşük bantta gerçek çiftler de yanlışlar da var, iki başlığı da oku.",
      "Gözlemden doğrulamak yeni bir iddia yaratır ve iddia silinemez. Onay bu yüzden istenir.",
    ],
  },
  "/evidence": {
    title: "Kanıt Kasası",
    steps: [
      "PDF, görsel ya da başka bir dosya yükle. PDF ve görselin metni ile üst verisi okunur, taranmış belge OCR ister; diğer dosyalar yalnız saklanır.",
      "Belgenin bir sayfa aralığından gözlem üret, gözlemi iddiaya terfi ettir.",
      "Belgenin yazarı, üretici yazılımı ve şirketi birer izdir. Oradan bir varlığa bağ kurabilirsin.",
    ],
    warnings: [
      "Kaynak sayfaların kopyaları burada görünmez, Kaynak Arşivi'nde durur.",
      "OCR metni tahmindir. Belgenin kendi metni kadar güvenilir değildir ve işaretlenir.",
    ],
  },
  "/archive": {
    title: "Kaynak Arşivi",
    steps: [
      "Bir gözlem iddiaya dönerken dayandığı metnin kopyası kendiliğinden alınır. Bu iş ağ kullanmaz.",
      "“Kaynağa bak” sayfayı yeniden indirir ve arşivdeki başlığın hâlâ orada olup olmadığını sınar.",
      "Üstteki süzgeçle hangi kaynağın yerinde, hangisinin değişmiş olduğunu gör.",
    ],
    warnings: [
      "Kopyanın varlığı güven puanına dokunmaz. Puana ancak canlı sayfayla karşılaştırılınca girer.",
      "“Kaynak değişmiş” arıza değil bulgudur: yazı düzenlenmiş ya da geri çekilmiştir, özgün metin artık yalnız sende olabilir.",
    ],
  },
  "/events": {
    title: "Olaylar",
    steps: [
      "Olay, birden çok iddianın anlattığı tek bir gerçek olaydır: bir sızıntı, bir duyuru, bir dava.",
      "Olay adayları birbirini doğrulayan iddia kümelerinden türer.",
      "Olayın güveni elle girilmez, en iyi desteklenen iddiasından gelir.",
    ],
    warnings: ["Bir iddianın öznesi ya bir varlık ya bir olaydır. İddiayı olaya bağlayınca varlık bağı kalkar, varlık olaya katılımcı olarak eklenir."],
  },
  "/graph": {
    title: "Graf",
    steps: [
      "Tek kayıt bir kaydın bağlarını listeler, Bütün ağ hepsini çizer. Çizimde daireler varlık, kareler olay; boyut bağ sayısını, karenin rengi olayın güvenini gösterir.",
      "Bir kaydın üzerine gelince komşuları öne çıkar ve ilişki adları görünür.",
      "Kaydı sürükleyip ayır, boş alanı sürükleyip çizimi kaydır, sağ üstten yakınlaştır.",
      "Klavyeyle Tab ile gez, Enter ya da Boşluk ile kaydı aç. Aynı bağlar altta liste olarak da durur.",
    ],
    warnings: ["Aynı graf her açılışta aynı yerleşir. Taşıdığın kayıtlar sayfadan ayrılınca yerine döner."],
  },
  "/selectors": {
    title: "Seçiciler",
    steps: [
      "Üstteki alana alan adı, IP, özet, CVE, ATT&CK tekniği, kripto adresi ya da “enlem, boylam” yapıştır. Türünü kendisi tanır.",
      "Toplanan her gözlem ve yüklenen her belge kendiliğinden taranır.",
      "Bir tür seçince o türün tamamını bir modüle sorabilirsin. Örnek: bütün CVE kayıtlarını KEV ve EPSS'e sormak.",
      "“Metinden çıkar” bir bülteni yapıştırıp göstergelerini toplamanın yoludur, seçmediğin değer kaydedilmez.",
    ],
    warnings: [
      "Düz yazılmış dörtlü sayılar çoğu zaman sürüm numarasıdır ve IP sayılmaz. Zararsızlaştırılmış yazım (1.2.3[.]4) her zaman gösterge sayılır.",
      "Yanlış eşleşme silinmez, listeden çıkarılır. Böylece yeniden taramada geri gelmez.",
    ],
  },
  "/selectors/view": {
    title: "Seçici",
    steps: [
      "Zenginleştirme sekmesindeki toplu düğme hedefe dokunmadan bilinen her şeyi toplar.",
      "Bulunan yeni seçiciler (IP, alt alan adı, ad sunucusu) Bağlantılar sekmesinde ve grafta belirir.",
      "Görüldüğü yerler bu değerin hangi kaynakta, hangi cümlede geçtiğini gösterir.",
      "Bir sonucu iddiaya çevirmek için sonucun altındaki düğmeyle gözlem yap, Terfi Kuyruğu'na düşer.",
    ],
    warnings: [
      "Aktif modül hedefin sunucusuna istek atar ve ayrıca onay ister.",
      "Saklanan yanıt yeniden sorulmaz. “Yeniden sor” ilgini o servise bir kez daha gösterir.",
    ],
  },
  "/investigations": {
    title: "Soruşturmalar",
    steps: [
      "Cevaplanacak bir soru yaz, kapsamındaki varlık ve olayları seç, hipotezlerini kur.",
      "İddiaları bulgu olarak ekle, kanıtların hangi hipotezi desteklediğini ya da çürüttüğünü işaretle.",
      "En az iki hipotez ve bir kanıt olunca ACH matrisi açılır. En olası hipotez en az tutarsızlığı olandır.",
      "Analizi ve sonucu yaz, TLP etiketini seç, raporu yazdır ya da Markdown olarak indir.",
    ],
    warnings: ["Rapora sistem yorum katmaz. Kendi çıkarımını Analiz ve Sonuç bölümünde kaynağın söylediğinden ayrı yaz."],
  },
  "/enrichment": {
    title: "Zenginleştirme",
    steps: [
      "Hangi kaynaklara sorulacağını seç. Kapattığın modül hiçbir yerde çalışmaz.",
      "Yerel listeler (KEV, ATT&CK, OFAC) bir kez indirilir ve bu bilgisayarda aranır.",
      "Son sorgular, hangi değerin hangi servise ne zaman sorulduğunun kaydıdır.",
    ],
    warnings: ["ATT&CK listesi yaklaşık 55 MB'tır, ilk indirme sürebilir.", "Yaptırım eşleşmesi ad eşleşmesidir, kimlik kanıtı değildir."],
  },
  "/tools": {
    title: "Araç Rehberi",
    steps: [
      "Kategoriye göre süz ya da ada ve işe göre ara. Hesap isteyen araçlar satırında yazar.",
      "Sorgu kurucu alanlardan bir arama sorgusu yazar, dört arama motorunda açar.",
      "Bir seçiciyle çalışıyorsan onun Dış araçlar sekmesini kullan, bağlantılar değerle hazır gelir.",
    ],
    warnings: ["Bağlantılar tarayıcında açılır. Giriş yapılmış hesapla yapılan arama o hesaba yazılır."],
  },
};

export function helpFor(pathname: string): PageHelp | null {
  const key = Object.keys(PAGE_HELP)
    .filter((k) => k === pathname || (k !== "/" && pathname.startsWith(`${k}/`)))
    .sort((a, b) => b.length - a.length)[0];
  return key ? PAGE_HELP[key] : null;
}
