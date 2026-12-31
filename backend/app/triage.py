"""
Faz 16 — Promote Kuyruğu (değerlendirme darboğazı).

**Neden var (ölçüm, 2026-09-05).** 224 gözlemin 223'ü promote edilmemişti. Bu bir bug değil:
promote, ham gözlemin Knowledge Graph'a gerçek olarak girdiği adım ve bilinçli olarak insan
kararı (Design Principle #7). Ama Faz 12 toplama tarafını otomatikleştirdi, değerlendirme
tarafı elle kaldı — sistem kendi kendine gözlem biriktiriyor, hiçbiri bilgiye dönüşmüyordu.

**Bu modülün aldığı karar: kararı insandan ALMAK değil, kararı ucuzlatmak.** Üç şey yapar:

1. `build_queue` — bekleyen gözlemleri sinyale göre sıralar. Sinyal, Faz 12'nin zaten
   kullandığı kuralın (`scanning.match_entities_in_text`) aynısı: gözlem bildiğimiz bir
   şeye değiyor mu. Deterministik, LLM'siz, ve her puan bir gerekçe listesiyle birlikte
   dönüyor — 180 kaydı toplu elerken kullanıcının neye güvendiğini bilmesi gerekiyor.
2. `dismiss` — ilgisiz gözlemleri toplu eler. Elenen gözlem SİLİNMEZ, "değerlendirildi,
   bilgiye dönüştürülmedi" olarak işaretlenir (Q17: yükselmeyen şey de kaybolmaz). İşaret
   ayrıca elenmiş gözlemin ertesi gün kuyruğa geri düşmemesi için gerekli.
3. `undismiss` — eleme geri alınabilir. Toplu bir işlemin geri dönüşü yoksa kullanıcı onu
   kullanmaz; kuyruğu eritmenin önündeki engel tam da bu tereddüt olurdu.

**Otomatik promote kuralı bu modülde YOK ve bu bilinçli.** Roadmap'in Faz 16 maddesi: önce
kuyruk kurulur, gerçek kuyruk bir kez elle eritilir, hangi kuralın güvenli olduğu ancak o
deneyimden sonra bilinir. Kuralı deneyimden önce yazmak, Faz 12'de yapılan hatanın
(roadmap'in "otomatik geçer" varsayımının yanlış çıkması) aynısı olurdu.
"""
import logging
import threading
import time
from datetime import datetime, timezone
from urllib.parse import urlparse

from app import stories
from app.db import data_version, fetch_all, fetch_one, graph_lock
from app.labels import tr_num
from app.models import (
    ObservationDismiss,
    ObservationDismissResult,
    ObservationQueue,
    QueueHostBucket,
    QueueItem,
    QueueStats,
    SignalReason,
)
from app.monitoring import _ACTIVE_INVESTIGATION_STATUSES
from app.scanning import contains_word, load_entity_rows, match_entities_in_text
from app.textfold import fold

logger = logging.getLogger(__name__)

# Otomatik yaşlanmanın eleme gerekçesi bununla başlar (app/aging.py). Kullanıcının kararından
# ayırt edilebilmesi için burada: aging bu modülü import ediyor, tersi döngü olurdu.
AGING_REASON_PREFIX = "Otomatik yaşlanma"

# Sinyal ağırlıkları. Toplam bir olasılık değil, bir SIRALAMA aracı — confidence.py'nin
# formülüyle karıştırılmamalı: orada bir iddianın ne kadar doğru olduğu hesaplanıyor, burada
# bir gözlemin insan bakışını ne kadar hak ettiği. Değerler tek bir kurala göre seçildi:
# "bildiğimiz bir entity'ye değmek" tek başına eşiği geçirmeli, geri kalan her şey ancak onu
# kuvvetlendirmeli. Kaynak güvenilirliği kendi başına eşiği geçiremez — güvenilir bir feed'in
# ilgisiz haberi hâlâ ilgisizdir.
SIGNAL_WEIGHTS = {
    "KNOWN_ENTITY": 0.40,
    "ACTIVE_INVESTIGATION": 0.25,
    "MONITORED_ENTITY": 0.15,
    "FROM_DOCUMENT": 0.20,
    "MANUAL_ENTRY": 0.15,
    "SOURCE_RELIABILITY": 0.10,
    # --- Faz 27: graf'ın Faz 12'den sonra kazandığı eksenler ---
    #
    # Ölçüm (2026-09-09, 142 bekleyen gözlem): skor dağılımı iki noktaya çökmüştü — 114 öğe
    # 0.07'de, 26 öğe 0.47'de. Ateşleyen tek gerçek ölçüt KNOWN_ENTITY'ydi; graf o günden
    # beri 58 entity, 80 ilişki, 6 olay ve 100 değme kazandı ve HİÇBİRİ skora girmiyordu.
    #
    # Aşağıdaki ağırlıkların hepsi, eklemeden ÖNCE gerçek kuyrukta kaç kez ateş ettiği
    # ölçülerek seçildi (Faz 20'nin dersi: gürültü maliyeti tahmin edilmez, ölçülür):
    #   EVENT_MATCH 5, RELATED_PAIR 5, MULTI_ENTITY 9, PENDING_CANDIDATE 26,
    #   DISMISSED_CANDIDATE 3.
    #
    # Ölçülüp ELENEN İKİ aday var, ikisi de "ateş ediyor ama ayırt etmiyor" diye:
    #   - **Doğrulama benzerliği** ("bu gözlem var olan bir claim'i doğruluyor olabilir",
    #     başlık token'larının Jaccard'ı): 142 öğenin yalnızca 1'i 0.20'yi geçti, 80'i 0.1
    #     bandında yığıldı.
    #   - **THIN_ENTITY** ("hakkında az şey bildiğimiz entity'ye değiyor"): kuyrukta 23 kez
    #     ateşledi ve iyi görünüyordu, ama grafın kendisi ölçülünce çöktü — 58 entity'nin
    #     56'sının HİÇ claim'i yok, 1'inin 28'i var. Yani "ince entity" pratikte tüm
    #     entity'ler demek: KNOWN_ENTITY'nin sabit bir yol arkadaşı, ayrı bir bilgi değil.
    #     (Asıl bulgu bu değil zaten: claim-entity bağının bu kadar seyrek olması Faz 21'in
    #     alanına giren ayrı bir sorun.)
    #
    # Hiçbiri tek başına eşiği geçirmiyor: "bak" demenin yolu hâlâ bildiğimiz bir şeye
    # değmek. Bunlar sıralamayı ayrıştırır, kapıyı açmaz.
    "EVENT_MATCH": 0.20,
    "RELATED_PAIR": 0.15,
    "MULTI_ENTITY": 0.10,
    "PENDING_CANDIDATE": 0.15,
    "DISMISSED_CANDIDATE": -0.10,
    "HOST_HISTORY": 0.15,
    # --- 2026-12-30 denetimi (gerçek kararlar üzerinde ölçüldü, 261 tutulan / 2.222 elle elenen) ---
    # Ad başlıkta geçiyorsa haber gerçekten onun hakkında: bilinen bir varlığa değen kayıtlardan
    # tutulanların %77'sinde ad başlıktaydı, elenenlerin %57'sinde.
    "HEADLINE_ENTITY": 0.10,
    # Tek negatif istisna. "Google Workspace promo code" bilinen varlığa değdiği için eşiği
    # geçiyordu; bu kalıba uyan 258 kararın 257'si eleme. Eşiğin altına iner, kuyrukta kalır.
    "COMMERCIAL_CONTENT": -0.40,
    # --- Faz 30: seçici katmanının kuyruğa girdisi ---
    #
    # KNOWN_SELECTOR, KNOWN_ENTITY ile AYNI ağırlıkta ve aynı anlamda: gözlem, kullanıcının bir
    # entity'ye bağladığı altyapıya (alan adı, IP, cüzdan) değiyor — "bildiğimiz bir şeye değmek",
    # eşiği geçmenin tek meşru yolu. Adı geçmeden yalnızca altyapısı geçen bir haber (ör. bir C2
    # alan adı) entity eşleştiricisinin hiç göremeyeceği bir sinyal.
    #
    # EXPLOITED_CVE ve DEFANGED_IOC sıralamayı ayrıştırır, kapıyı açmaz (Faz 27 kuralı). Ölçüm
    # (2026-10-24, 3.870 bekleyen): KEV'deki bir CVE'yi geçiren 15 gözlem (11'i zaten eşiğin
    # üstünde), defang'li gösterge taşıyan 4 gözlem.
    "KNOWN_SELECTOR": 0.40,
    "EXPLOITED_CVE": 0.25,
    "DEFANGED_IOC": 0.10,
}

# Bu eşiğin ÜSTÜ "bak", altı "toplu elenebilir". Tam olarak KNOWN_ENTITY ağırlığına eşit:
# eşiği geçmenin tek yolu bildiğimiz bir şeye değmek. Faz 27'nin eklediği pozitif sinyallerin
# hiçbiri tek başına buraya ulaşmıyor (en büyüğü 0.20) — bu bilinçli: yeni eksenler sıralamayı
# ayrıştırsın diye eklendi, "insan baksın" kararının tanımını genişletsin diye değil.
HIGH_SIGNAL_THRESHOLD = 0.40

# Faz 27 — Q14'ün v1 kararının gözden geçirilmesi.
#
# Sinyalin İŞARETİ de ölçümle seçildi. İlk hali negatifti ("çok elediğin kaynağı aşağı çek",
# -0.15 × oran) ve dağılımı BOZDU: entity eşleşmesi olmayan bir gözlemin tabanı yalnızca
# SOURCE_RELIABILITY (0.07) olduğu için ceza tabanı eziyor, 59 öğe 0.0'da yeni bir yığın
# oluşturuyordu — kırmaya çalıştığımız problemin aynısı, sadece başka bir noktada. Aynı bilgi
# pozitif yazıldığında (az elediğin kaynak PUAN KAZANIR) sıralama monoton biçimde yayılıyor
# ve taban hiç görünmüyor. Bilgi aynı, davranış farklı.
#
# Q13/Q14: "kullanıcının davranışı loglanır ama v1'de prioritization'ı otomatik ETKİLEMEZ."
# Gerekçesi opak bir geri besleme döngüsü kurmamaktı ve v1'de doğruydu: elde karar yoktu.
# Bugün 377 gözlemin 180'i elle elenmiş durumda ve ölçüm şunu söylüyor — host bazında eleme
# oranı, graf'taki HERHANGİ bir sinyalden daha ayırt edici:
#     theregister %0, arstechnica %0, wired %0, theverge %42, securityaffairs %44,
#     openai %46, techcrunch %53, krebsonsecurity %81, cisa.gov %88, bleepingcomputer %93
# Bu, kullanıcının kendi açıklanmış tercihidir ve onu yok saymak kuyruğu her gün yeniden
# aynı elle temizletmek demekti.
#
# **Payda "karar verilmiş" olmalı, "toplanmış" değil.** İlk ölçümde oran elenmiş/TOPLAM
# alınmıştı ve yanıltıcıydı: arstechnica ve wired "%0 eleniyor" görünüyordu, oysa o 30
# gözlemin hiçbirine daha bakılmamıştı (Faz 24'te eklenen taze kaynaklar). Doğru payda
# elenmiş + claim üretmiş; o hesapla tablo tamamen değişiyor:
#     openai %51 (58 karar), securityaffairs %69 (23), theverge %82 (45), techcrunch %82 (52),
#     krebsonsecurity %90 (10), bleepingcomputer %93 (15), cisa.gov %100 (30).
# Kararı olmayan kaynak (arstechnica, wired, theregister) bu sinyali HİÇ almaz — "bilinmiyor"
# ile "hep eleniyor" aynı şey değildir ve bilinmeyene uydurma bir değer atamak, ölçmediğimiz
# şeyi ölçmüş gibi göstermek olurdu.
#
# Döngü riski üç şekilde sınırlandı: (1) ağırlık küçük ve yalnızca POZİTİF (yukarıdaki not:
# önce negatif denendi, dağılımı bozdu) — hiçbir şeyi kuyruktan çıkarmaz ya da cezalandırmaz,
# çok elenen kaynak yalnızca bu puanı kazanamaz; (2) yeterli kanıt şartı var (aşağıdaki eşik) —
# üç kayıtlık bir host'un oranı istatistik değil gürültüdür; (3) gerekçe listesinde AÇIKÇA
# yazılır ("bu kaynağın %88'ini eledin"), yani kullanıcı skorun neden düştüğünü görür ve
# host filtresiyle o kaynağın tamamını her an tam olarak görebilir.
HOST_RATE_MIN_DECIDED = 10

# Aday adı eşleşmesinin asgari uzunluğu — `scanning.MIN_ENTITY_MATCH_LENGTH` ile aynı
# gerekçe: kısa desen her metinde tutar.
MIN_CANDIDATE_MATCH_LENGTH = 4


def normalize_host(url: str | None) -> str | None:
    """`www.` kırpılmış host. Kaynak eşleştirmesi ve kuyruk gruplaması aynı normalizasyonu
    kullanmalı; ayrı ayrı yazılsaydı "theverge.com" ve "www.theverge.com" iki farklı kova
    olurdu ve toplu eleme yarım iş yapardı."""
    if not url:
        return None
    try:
        host = (urlparse(url).netloc or "").lower().strip()
    except ValueError:
        return None
    if not host:
        return None
    host = host.split("@")[-1].split(":")[0]
    return host[4:] if host.startswith("www.") else host


def _needles(names: list[str]) -> list[tuple[str, str]]:
    """(görünen ad, aranacak küçük harf) çiftleri. Arama kelime sınırlı (`contains_word`):
    `scanning.match_entities_in_text` ile AYNI disiplin — düz `in` kontrolü "Meta"yı
    "metadata" içinde bulurdu."""
    out = []
    for name in names:
        needle = fold(name).strip()
        if len(needle) >= MIN_CANDIDATE_MATCH_LENGTH:
            out.append((name, needle))
    return out


# ---- Bağlam yükleme (kuyruk başına BİR kez) ------------------------------

def _load_context(conn) -> dict:
    """Skorlama için gereken graf bilgisi, gözlem başına değil kuyruk başına okunur.

    F58'de collector tarafında öğrenilen ders: 223 satırlık bir listede satır başına sorgu
    atmak kuyruğu kullanılamaz hale getirir."""
    entity_rows = load_entity_rows(conn)

    monitored = {
        row["target_id"]
        for row in fetch_all(
            conn.execute(
                "MATCH (m:Monitor) WHERE m.active = true AND m.target_type = 'Entity' "
                "RETURN m.target_id AS target_id"
            )
        )
    }
    investigated = {
        row["id"]
        for row in fetch_all(
            conn.execute(
                "MATCH (i:Investigation)-[:INCLUDES]->(e:Entity) WHERE i.status IN $statuses "
                "RETURN e.id AS id",
                {"statuses": list(_ACTIVE_INVESTIGATION_STATUSES)},
            )
        )
    }

    # Kaynak önerisi host üzerinden: gözlem bir Source'a bağlı DEĞİL (bağ promote anında
    # kuruluyor), ama zamanlanmış tarama onu bir Source'un feed'inden çekti. Host eşleşmesi
    # bu kaybolan bağı geri kurmanın deterministik yolu — ve yalnızca ÖNERİ, kararı kullanıcı
    # veriyor.
    source_by_host: dict[str, dict] = {}
    for row in fetch_all(
        conn.execute(
            "MATCH (s:Source) RETURN s.id AS id, s.name AS name, s.url AS url, "
            "s.reliability AS reliability"
        )
    ):
        host = normalize_host(row["url"])
        # İlk gelen kazanır: aynı host'ta iki kaynak varsa hangisinin önerileceği keyfi
        # olurdu; öneriyi kullanıcı zaten değiştirebiliyor.
        if host and host not in source_by_host:
            source_by_host[host] = row

    # --- Faz 27: graf'ın yeni eksenleri ---
    # Hepsi kuyruk başına BİR kez okunuyor; gözlem başına sorgu 142 satırlık bir listede
    # N+1 olurdu (F58'in dersi, bu modülün en başındaki gerekçenin aynısı).
    entity_to_event: dict[str, set[str]] = {}
    for row in fetch_all(
        conn.execute("MATCH (e:Entity)-[:INVOLVED_IN]->(ev:Event) "
                     "RETURN e.id AS entity_id, ev.id AS event_id, ev.title AS title")
    ):
        entity_to_event.setdefault(row["entity_id"], set()).add(row["title"] or row["event_id"])

    related_pairs = {
        frozenset((row["a"], row["b"]))
        for row in fetch_all(
            conn.execute(
                "MATCH (a:Entity)-[r:ENTITY_RELATION]->(b:Entity) WHERE r.status = 'ACTIVE' "
                "RETURN a.id AS a, b.id AS b"
            )
        )
    }

    # Entity adayları: claim metinlerinden çıkarılmış ama henüz karara bağlanmamış adlar.
    # Ölçümün en beklenmedik sonucu buydu — kuyruğun 142 öğesinin 116'sında hiçbir entity
    # eşleşmiyor ve o yığını kırabilen tek pozitif sinyal bu: 23 öğe, bilinen bir entity'ye
    # değmediği halde, claim'lerde tekrar eden bir adı içeriyor.
    #
    # `entity_candidates` adayları her çağrıda claim metinlerinden yeniden çıkarıyor
    # (deterministik, saklanmıyor — bkz. app/entityextract.py). Kuyruk başına bir kez.
    from app.entityextract import entity_candidates

    pending_candidate_names: list[str] = []
    dismissed_candidate_names: list[str] = []
    try:
        for cand in entity_candidates(conn, include_decided=True):
            if cand["status"] == "PENDING":
                pending_candidate_names.append(cand["name"])
            elif cand["status"] == "DISMISSED":
                dismissed_candidate_names.append(cand["name"])
    except Exception:  # noqa: BLE001 - aday çıkarma kuyruğu ASLA düşürmemeli
        logger.exception("Varlık adayları çıkarılamadı; kuyruk bu sinyal olmadan kuruluyor")

    # Host bazında eleme oranı (Q14 revizyonu, ağırlığın başındaki nota bak).
    host_totals: dict[str, dict] = {}
    prior_decisions: dict[str | None, str] = {}
    for row in fetch_all(
        conn.execute(
            "MATCH (o:Observation) WHERE o.source_url IS NOT NULL "
            "OPTIONAL MATCH (o)-[:PRODUCED]->(c:Claim) "
            "RETURN o.source_url AS url, o.dismissed AS dismissed, o.dismiss_reason AS reason, c.id AS claim_id"
        )
    ):
        host = normalize_host(row["url"])
        if not host:
            continue
        # Otomatik yaşlanma bir KARAR değildir. Sayıldığında bakılmayan her haber "eledin" diye
        # yazılıyor, kaynağın puanı kendiliğinden düşüyordu (5.413 otomatik / 2.222 elle eleme) —
        # tam da bu sinyalin kurmamaya söz verdiği geri besleme döngüsü.
        if row["dismissed"] and not row["claim_id"] and (row["reason"] or "").startswith(AGING_REASON_PREFIX):
            continue
        page = stories.url_key(row["url"])
        if row["claim_id"]:
            prior_decisions[page] = "KEPT"
        elif row["dismissed"]:
            prior_decisions.setdefault(page, "DISMISSED")
        bucket = host_totals.setdefault(host, {"decided": 0, "dismissed": 0})
        # "Karar verilmiş" = elenmiş YA DA claim üretmiş. Bekleyenler paydaya girmiyor:
        # girseydi taze toplanmış bir feed, henüz bakılmadığı için "az eleniyor" görünürdü —
        # ilk ölçümde tam olarak bu oldu (yukarıdaki nota bak).
        #
        # `promoted` alanı TEK BAŞINA yetmiyor: eşiği geçmeyen bir promote de gerçek bir
        # karardır ama `promoted` false kalır (F32). Claim üretmiş olmak doğru ölçüt.
        if row["dismissed"] or row["claim_id"]:
            bucket["decided"] += 1
            if row["dismissed"]:
                bucket["dismissed"] += 1
    host_dismiss_rate = {
        host: b["dismissed"] / b["decided"]
        for host, b in host_totals.items()
        if b["decided"] >= HOST_RATE_MIN_DECIDED
    }

    # Faz 30: bekleyen gözlemlerin seçicileri, KEV'deki CVE'ler ve entity'ye bağlı seçiciler.
    # Kuyruk başına üç sorgu; gözlem başına sorgu yok (F58'in dersi).
    obs_selectors: dict[str, list[tuple[str, bool]]] = {}
    for row in fetch_all(conn.execute(
        "MATCH (s:Selector)-[r:SEEN_IN]->(o:Observation) WHERE o.promoted = false AND s.status <> 'IGNORED' "
        "RETURN o.id AS oid, s.id AS sid, r.defanged AS defanged"
    )):
        obs_selectors.setdefault(row["oid"], []).append((row["sid"], bool(row["defanged"])))
    # Seçici başına SON başarılı KEV koşusu esas: katalogdan çıkarılan bir CVE eski bir koşu
    # yüzünden "sömürülüyor" kalmasın (engine.exploited_cves ile aynı kural).
    latest_kev: dict[str, tuple] = {}
    for row in fetch_all(conn.execute(
        "MATCH (r:EnrichmentRun) WHERE r.module = 'kev' AND r.status = 'DONE' "
        "RETURN r.selector_id AS sid, r.finished_at AS at, r.summary AS summary"
    )):
        prev = latest_kev.get(row["sid"])
        if prev is None or (row["at"] and row["at"] > prev[0]):
            latest_kev[row["sid"]] = (row["at"], row["summary"])
    exploited = {sid for sid, (_, s) in latest_kev.items() if s and '"in_kev": true' in s}
    linked_selectors: dict[str, list[str]] = {}
    for row in fetch_all(conn.execute(
        "MATCH (s:Selector)-[:SELECTOR_OF]->(e:Entity) RETURN s.id AS sid, e.name AS name"
    )):
        linked_selectors.setdefault(row["sid"], []).append(row["name"])

    return {
        "obs_selectors": obs_selectors,
        "exploited_cves": exploited,
        "linked_selectors": linked_selectors,
        "entity_rows": entity_rows,
        "monitored": monitored,
        "investigated": investigated,
        "source_by_host": source_by_host,
        "entity_to_event": entity_to_event,
        "related_pairs": related_pairs,
        "pending_candidate_names": pending_candidate_names,
        "dismissed_candidate_names": dismissed_candidate_names,
        # Ad başına normalizasyon kuyruk başına BİR kez: 3.000+ gözlem × 500+ ad için her
        # karşılaştırmada strip/lower yapmak kuyruk süresinin yarısıydı.
        "pending_candidate_needles": _needles(pending_candidate_names),
        "dismissed_candidate_needles": _needles(dismissed_candidate_names),
        "host_dismiss_rate": host_dismiss_rate,
        "host_totals": host_totals,
        "prior_decisions": prior_decisions,
    }


# ---- Skorlama ------------------------------------------------------------

def score_observation(observation, ctx: dict) -> tuple[float, list[SignalReason], list[dict], dict]:
    """Bir gözlemin sinyal puanı, gerekçeleri, eşleşen entity'leri ve önerileri.

    Puan tek bir sayı olarak dönseydi kuyruk bir kara kutu olurdu. Her gerekçe kendi
    ağırlığını taşıyor; toplam bunların toplamı (1.0'da kırpılmış) — kullanıcı bir satırın
    neden üstte olduğunu açıp görebiliyor (Auditability)."""
    reasons: list[SignalReason] = []
    matched = match_entities_in_text(ctx["entity_rows"], observation.raw_content)

    if matched:
        names = list(dict.fromkeys(m["name"] for m in matched))
        reasons.append(
            SignalReason(
                code="KNOWN_ENTITY",
                text=f"Bildiğimiz varlığa değiyor: {', '.join(names)}",
                weight=SIGNAL_WEIGHTS["KNOWN_ENTITY"],
            )
        )
        in_title = match_entities_in_text(ctx["entity_rows"], stories.headline(observation.raw_content))
        if in_title:
            reasons.append(
                SignalReason(
                    code="HEADLINE_ENTITY",
                    text="Adı başlıkta geçiyor: " + ", ".join(dict.fromkeys(m["name"] for m in in_title)),
                    weight=SIGNAL_WEIGHTS["HEADLINE_ENTITY"],
                )
            )
        in_investigation = [m for m in matched if m["id"] in ctx["investigated"]]
        if in_investigation:
            reasons.append(
                SignalReason(
                    code="ACTIVE_INVESTIGATION",
                    text=(
                        "Açık bir soruşturmanın kapsamındaki varlık: "
                        + ", ".join(dict.fromkeys(m["name"] for m in in_investigation))
                    ),
                    weight=SIGNAL_WEIGHTS["ACTIVE_INVESTIGATION"],
                )
            )
        monitored = [m for m in matched if m["id"] in ctx["monitored"]]
        if monitored:
            reasons.append(
                SignalReason(
                    code="MONITORED_ENTITY",
                    text="İzlemeye alınmış varlık: "
                    + ", ".join(dict.fromkeys(m["name"] for m in monitored)),
                    weight=SIGNAL_WEIGHTS["MONITORED_ENTITY"],
                )
            )

        # --- Faz 27: graf'ın eksenleri ---
        event_titles: list[str] = []
        for m in matched:
            event_titles.extend(ctx["entity_to_event"].get(m["id"], ()))
        event_titles = list(dict.fromkeys(event_titles))
        if event_titles:
            reasons.append(
                SignalReason(
                    code="EVENT_MATCH",
                    text="Bilinen bir olayın tarafı: " + ", ".join(event_titles),
                    weight=SIGNAL_WEIGHTS["EVENT_MATCH"],
                )
            )

        unique_ids = list(dict.fromkeys(m["id"] for m in matched))
        if len(unique_ids) >= 2:
            reasons.append(
                SignalReason(
                    code="MULTI_ENTITY",
                    text=f"Aynı gözlemde {len(unique_ids)} bilinen varlık birlikte geçiyor",
                    weight=SIGNAL_WEIGHTS["MULTI_ENTITY"],
                )
            )
            by_id = {m["id"]: m["name"] for m in matched}
            pairs = [
                (by_id[a], by_id[b])
                for i, a in enumerate(unique_ids)
                for b in unique_ids[i + 1:]
                if frozenset((a, b)) in ctx["related_pairs"]
            ]
            if pairs:
                reasons.append(
                    SignalReason(
                        code="RELATED_PAIR",
                        text="Aralarında zaten kurulmuş bir ilişki olan varlıklar: "
                        + ", ".join(f"{a} ↔ {b}" for a, b in pairs),
                        weight=SIGNAL_WEIGHTS["RELATED_PAIR"],
                    )
                )


    seen = ctx.get("obs_selectors", {}).get(observation.id, [])
    if seen:
        linked = ctx.get("linked_selectors", {})
        touching = [(sid, linked[sid]) for sid, _ in seen if sid in linked]
        if touching and not matched:
            reasons.append(
                SignalReason(
                    code="KNOWN_SELECTOR",
                    text="Bir varlığa bağlı altyapıya değiyor: "
                    + ", ".join(f"{sid.split(':', 1)[1]} ({', '.join(names)})" for sid, names in touching[:3]),
                    weight=SIGNAL_WEIGHTS["KNOWN_SELECTOR"],
                )
            )
        kev = sorted({sid.split(":", 1)[1] for sid, _ in seen if sid in ctx.get("exploited_cves", set())})
        if kev:
            reasons.append(
                SignalReason(
                    code="EXPLOITED_CVE",
                    text="Gerçekte sömürülen açık (CISA KEV): " + ", ".join(kev[:4]) + (" …" if len(kev) > 4 else ""),
                    weight=SIGNAL_WEIGHTS["EXPLOITED_CVE"],
                )
            )
        defanged = sum(1 for _, d in seen if d)
        if defanged:
            reasons.append(
                SignalReason(
                    code="DEFANGED_IOC",
                    text=f"Yazar {defanged} göstergeyi bilerek etkisizleştirerek yazmış (defang), tehdit raporu işareti",
                    weight=SIGNAL_WEIGHTS["DEFANGED_IOC"],
                )
            )

    if observation.from_evidence:
        # Belge kuyruğa kendi kendine düşmedi; kullanıcı onu bilerek yükledi. Pasif bir
        # feed öğesiyle aynı sırada bekletmek yanlış olurdu.
        reasons.append(
            SignalReason(
                code="FROM_DOCUMENT",
                text=(
                    "Elle yüklenmiş bir belgeden çıkarıldı"
                    + (f" ({observation.from_evidence.file_name})" if observation.from_evidence.file_name else "")
                ),
                weight=SIGNAL_WEIGHTS["FROM_DOCUMENT"],
            )
        )
    elif not observation.source_url:
        reasons.append(
            SignalReason(
                code="MANUAL_ENTRY",
                text="Elle girilmiş gözlem, otomatik toplanmadı",
                weight=SIGNAL_WEIGHTS["MANUAL_ENTRY"],
            )
        )

    host = normalize_host(observation.source_url)
    source = ctx["source_by_host"].get(host) if host else None
    if source:
        weight = round(SIGNAL_WEIGHTS["SOURCE_RELIABILITY"] * (source["reliability"] or 0.0), 3)
        reasons.append(
            SignalReason(
                code="SOURCE_RELIABILITY",
                text=f"Tanınan kaynak: {source['name']} (güvenilirlik {tr_num(source['reliability'])})",
                weight=weight,
            )
        )

    # Entity adayı eşleşmesi — `matched` bloğunun DIŞINDA, bilerek: bu sinyalin bütün değeri
    # bilinen hiçbir entity'ye değmeyen gözlemlerde. Ölçüm: 26 öğede ateşliyor, 23'ünde
    # başka hiçbir pozitif sinyal yok.
    low = fold(observation.raw_content)
    pending_hits = [n for n, needle in ctx["pending_candidate_needles"] if contains_word(low, needle)]
    if pending_hits:
        reasons.append(
            SignalReason(
                code="PENDING_CANDIDATE",
                text="İddialarda tekrar eden, henüz karara bağlanmamış ad: "
                + ", ".join(pending_hits[:5]),
                weight=SIGNAL_WEIGHTS["PENDING_CANDIDATE"],
            )
        )
    dismissed_hits = [n for n, needle in ctx["dismissed_candidate_needles"] if contains_word(low, needle)]
    if dismissed_hits:
        reasons.append(
            SignalReason(
                code="DISMISSED_CANDIDATE",
                text="Varlık olmadığına karar verdiğin ad(lar) geçiyor: "
                + ", ".join(dismissed_hits[:5]),
                weight=SIGNAL_WEIGHTS["DISMISSED_CANDIDATE"],
            )
        )

    # Q14 revizyonu (ağırlık tablosundaki uzun nota bak): kullanıcının bu kaynakta verdiği
    # kararlar. Ağırlık TUTMA oranıyla ölçekleniyor — çok elediğin bir kaynak ceza almaz,
    # yalnızca bu puanı kazanamaz. Hiçbir şeyi gizlemez, yalnızca sıralar.
    rate = ctx["host_dismiss_rate"].get(host) if host else None
    if rate is not None:
        totals = ctx["host_totals"].get(host, {})
        decided = totals.get("decided", 0)
        kept = decided - totals.get("dismissed", 0)
        reasons.append(
            SignalReason(
                code="HOST_HISTORY",
                text=(
                    f"Bu kaynakta karar verdiğin {decided} gözlemden {kept} tanesini tuttun "
                    f"(%{(1 - rate) * 100:.0f})"
                ),
                weight=round(SIGNAL_WEIGHTS["HOST_HISTORY"] * (1 - rate), 3),
            )
        )

    if observation.source_url and stories.is_commercial(observation.raw_content):
        reasons.append(
            SignalReason(
                code="COMMERCIAL_CONTENT",
                text="Başlık bir indirim, alışveriş listesi ya da bülten derlemesi gibi",
                weight=SIGNAL_WEIGHTS["COMMERCIAL_CONTENT"],
            )
        )

    prior = ctx.get("prior_decisions", {}).get(stories.url_key(observation.source_url))
    if prior:
        # Ağırlığı 0: değişen metin yeni bir bilgi de taşıyabilir. Kısa liste bunu ayrıca kullanır.
        reasons.append(
            SignalReason(
                code="PREVIOUS_VERSION",
                text="Bu sayfanın önceki sürümünü " + ("iddiaya dönüştürdün" if prior == "KEPT" else "eledin")
                + "; metin o günden beri değişmiş",
                weight=0.0,
            )
        )

    if observation.injection_hits:
        # Ağırlığı bilerek 0: bu bir sinyal değil, bir UYARI. Puanı yükseltseydi bir prompt
        # injection denemesi kendini kuyruğun tepesine taşıyabilirdi — Q22'nin tam tersi.
        reasons.append(
            SignalReason(
                code="INJECTION_WARNING",
                text=f"Metinde talimat-görünümlü {len(observation.injection_hits)} ifade var, puana etkisi yok, dikkat gerektirir",
                weight=0.0,
            )
        )

    if observation.text_source == "ocr":
        reasons.append(
            SignalReason(
                code="OCR_TEXT",
                text="Metin OCR ile tahmin edildi, belgenin kendi metin katmanı değil",
                weight=0.0,
            )
        )

    # Faz 27 ile negatif ağırlıklar da var; alt sınır 0 — eksi bir sıralama puanı
    # "eleme kararı" gibi okunurdu, oysa bu modül karar vermiyor, sıralıyor.
    score = round(max(0.0, min(1.0, sum(r.weight for r in reasons))), 3)
    suggestion = {
        "suggested_source_id": source["id"] if source else None,
        "suggested_source_name": source["name"] if source else None,
        # Birden fazla entity eşleşirse ilki önerilir; kullanıcı diyalogda değiştirebilir.
        # Faz 11'in F15/F16 dersi: entity bağı atlanabiliyorsa sonradan onarılabilir olmalı.
        "suggested_entity_id": matched[0]["id"] if matched else None,
        "host": host,
        "prior_decision": prior,
    }
    return score, reasons, matched, suggestion


# ---- Kuyruk --------------------------------------------------------------

_PENDING_WHERE = (
    "o.promoted = false AND (o.dismissed IS NULL OR o.dismissed = false)"
)


def _pending_observations(conn) -> list:
    """Bekleyen gözlemler: promote edilmemiş, elenmemiş ve HİÇ claim üretmemiş.

    Üçüncü koşul şart: eşiği geçmeyen bir promote de bir Claim üretir ve `promoted` false
    kalır (F32). O gözlem değerlendirilmiştir — kuyrukta durursa kullanıcı aynı kararı ikinci
    kez vermeye çalışır ve 409 alır."""
    # Geç import: routers.observations bu modülü kendisi import ediyor (döngüyü kırar).
    # scanning.py'nin `collect_from_url` içindeki aynı deseni izliyor.
    from app.routers.observations import _FIELDS_FULL, _FROM_EVIDENCE, _PRODUCED, _observation_from_row

    rows = fetch_all(
        conn.execute(
            f"MATCH (o:Observation) WHERE {_PENDING_WHERE} {_PRODUCED}{_FROM_EVIDENCE}"
            f"RETURN {_FIELDS_FULL} ORDER BY o.created_at DESC"
        )
    )
    return [_observation_from_row(row) for row in rows if not row.get("produced_claim_id")]


def pending_count(conn) -> int:
    """Bekleyen gözlem sayısı, `_pending_observations` ile aynı tanımla ama veritabanında sayılarak.

    Nav rozeti yalnız bu sayıyı istiyor. `build_queue` her bekleyen gözlemi Python'da puanlıyor ve
    önbelleği `data_version`'a bağlı: otomatik tarama her yazışta sürümü artırdığı için tarama
    sürerken rozetin her sorusu baştan skorlama demekti (09-26: 1.377 bekleyen, ~80 sn'lik istek)."""
    row = fetch_one(
        conn.execute(
            f"MATCH (o:Observation) WHERE {_PENDING_WHERE} "
            "OPTIONAL MATCH (o)-[:PRODUCED]->(c:Claim) "
            "WITH o, count(c) AS claims WHERE claims = 0 "
            "RETURN count(o) AS n"
        )
    )
    return int(row["n"]) if row else 0


def _counts(conn) -> dict:
    """Kuyruk sağlığı sayaçları. Roadmap: '221 rakamı ancak API'ye elle sorulunca çıktı.'"""
    total = fetch_one(conn.execute("MATCH (o:Observation) RETURN count(o) AS n"))["n"]
    dismissed = fetch_one(
        conn.execute("MATCH (o:Observation) WHERE o.dismissed = true RETURN count(o) AS n")
    )["n"]
    return {"total": total, "dismissed": dismissed}


# Skorlanmış kuyruğun önbelleği. Arayüz kuyruk derinliğini her sayfada 60 sn'de bir soruyor
# (nav rozeti) ve kuyruk büyüdükçe her soru 3.000+ gözlemin baştan skorlanması demekti. Anahtar
# grafın sürümü (`db.data_version`): herhangi bir yazma isteği ya da yeni gözlem önbelleği
# geçersiz kılar. Süre tavanı yaş bilgisinin (`age_days`) bayatlamaması ve sürüm sayacını
# artırmayı unutan olası bir yazma yolu için emniyet.
QUEUE_CACHE_TTL_SECONDS = 300
_queue_cache: dict = {"version": None, "at": 0.0, "scored": None, "stats": None}
_queue_cache_lock = threading.Lock()


def build_queue(
    conn,
    *,
    limit: int = 200,
    offset: int = 0,
    host: str | None = None,
    max_score: float | None = None,
    min_score: float | None = None,
    view: str = "all",
) -> ObservationQueue:
    """Bekleyen gözlemler, sinyale göre sıralı, kuyruk sağlığıyla birlikte.

    `stats` her zaman kuyruğun TAMAMI üzerinden hesaplanır, sayfalanmış `items` üzerinden
    değil — yoksa "kaç gözlem bekliyor" sorusu sayfa boyutuna göre farklı cevap verirdi.
    `host`/`max_score` filtreleri toplu eleme içindir: "bu feed'in tamamı" ya da "sinyalsiz
    olanların tamamı" tek seferde seçilebilsin diye."""
    scored, stats = _scored_queue(conn)

    filtered = scored
    if view == "shortlist":
        filtered = _shortlist(scored)
    if host:
        wanted = normalize_host(f"//{host}") or host.lower()
        filtered = [i for i in filtered if (i.host or "(adres yok)") in (wanted, host)]
    # `min_score` KAPSAYICI (>=), `max_score` DIŞLAYICI (<). Simetrik olmamaları bilinçli:
    # kuyruğun iki yakası tam olarak HIGH_SIGNAL_THRESHOLD'da ayrılıyor ve ikisi de kapsayıcı
    # olsaydı eşiğe tam oturan bir gözlem hem "yüksek sinyal" hem "gürültü" listesinde
    # çıkardı — toplu elemede bu, bakılması gereken bir kaydın yanlışlıkla elenmesi demek.
    if max_score is not None:
        filtered = [i for i in filtered if i.signal_score < max_score]
    if min_score is not None:
        filtered = [i for i in filtered if i.signal_score >= min_score]

    # Filtrelerden SONRA: "bu sitenin haberleri" sorulunca temsilci o sitenin kaydı olmalı.
    if view == "stories":
        filtered = stories.representatives(filtered)

    # Eşit puanda yeni olan üstte: aynı derecede ilgili iki haberden taze olanı üzerine iş
    # yapılabilir olandır. `sorted` (yerinde değil): liste önbellekle paylaşılıyor.
    filtered = sorted(filtered, key=lambda i: (-i.signal_total, -(i.created_at.timestamp() if i.created_at else 0)))

    return ObservationQueue(
        stats=stats,
        items=filtered[offset : offset + limit],
        matched=len(filtered),
        high_signal_threshold=HIGH_SIGNAL_THRESHOLD,
    )


def _scored_queue(conn) -> tuple[list[QueueItem], QueueStats]:
    version = data_version()
    with _queue_cache_lock:
        cached = _queue_cache
        if (
            cached["version"] == version
            and cached["scored"] is not None
            and time.monotonic() - cached["at"] < QUEUE_CACHE_TTL_SECONDS
        ):
            return cached["scored"], cached["stats"]
    scored, stats = _score_all(conn)
    with _queue_cache_lock:
        _queue_cache.update(version=version, at=time.monotonic(), scored=scored, stats=stats)
    return scored, stats


def _shortlist(scored: list[QueueItem]) -> list[QueueItem]:
    return stories.shortlist(scored, threshold=HIGH_SIGNAL_THRESHOLD)


def _score_all(conn) -> tuple[list[QueueItem], QueueStats]:
    ctx = _load_context(conn)
    pending = _pending_observations(conn)

    scored: list[QueueItem] = []
    now = datetime.now(timezone.utc)
    for observation in pending:
        score, reasons, matched, suggestion = score_observation(observation, ctx)
        created = observation.created_at
        age_days = max(0, (now - created).days) if created else 0
        scored.append(
            QueueItem(
                **observation.model_dump(),
                signal_score=score,
                signal_total=round(max(0.0, sum(r.weight for r in reasons)), 3),
                signal_reasons=reasons,
                matched_entities=matched,
                age_days=age_days,
                **suggestion,
            )
        )

    story_of = stories.group(scored)
    members: dict[str, list[QueueItem]] = {}
    for item in scored:
        item.story_id = story_of[item.id]
        members.setdefault(item.story_id, []).append(item)
    for group in members.values():
        ids = [i.id for i in group]
        hosts = list(dict.fromkeys(i.host for i in group if i.host))
        for item in group:
            item.story_ids, item.story_hosts = ids, hosts

    # İstatistikler filtreden ÖNCE, kuyruğun tamamı üzerinden.
    counts = _counts(conn)
    high = sum(1 for item in scored if item.signal_score >= HIGH_SIGNAL_THRESHOLD)
    buckets: dict[str, dict] = {}
    for item in scored:
        key = item.host or "(adres yok)"
        bucket = buckets.setdefault(key, {"count": 0, "high_signal": 0})
        bucket["count"] += 1
        if item.signal_score >= HIGH_SIGNAL_THRESHOLD:
            bucket["high_signal"] += 1
    oldest = min((item.created_at for item in scored), default=None)

    from app import aging  # geç import: aging bu modülü import ediyor

    last = aging.last_run()
    stats = QueueStats(
        aging_enabled=aging.enabled(),
        aging_low_signal_days=aging.LOW_SIGNAL_DAYS,
        aging_high_signal_days=aging.HIGH_SIGNAL_DAYS,
        aging_last_run_at=last["at"],
        aging_last_dismissed=last["dismissed"],
        pending=len(scored),
        dismissed=counts["dismissed"],
        # "Değerlendirilmiş" = kuyruktan çıkmış her şey: promote edilmiş, eşik altı claim
        # üretmiş ya da elenmiş.
        evaluated=counts["total"] - len(scored) - counts["dismissed"],
        total=counts["total"],
        high_signal=high,
        stories=len(members),
        shortlist=len(_shortlist(scored)),
        noise=len(scored) - high,
        oldest_pending_at=oldest,
        oldest_pending_age_days=max(0, (now - oldest).days) if oldest else None,
        hosts=sorted(
            (QueueHostBucket(host=k, **v) for k, v in buckets.items()),
            key=lambda b: (-b.count, b.host),
        ),
    )
    return scored, stats


def suggestions_for(conn, observations: list) -> dict[str, dict]:
    """Verilen gözlemler için kaynak/entity önerileri — bağlam bir kez yüklenerek.

    Toplu promote'un ihtiyacı: kullanıcı kümeye tek bir kaynak dayatmak yerine "her kayıt
    kendi önerisini kullansın" diyebiliyor (kuyrukta gördüğü öneriler zaten bunlar)."""
    ctx = _load_context(conn)
    return {o.id: score_observation(o, ctx)[3] for o in observations}


# ---- Eleme ---------------------------------------------------------------

def dismiss(conn, payload: ObservationDismiss) -> ObservationDismissResult:
    """Gözlemleri "değerlendirildi, bilgiye dönüştürülmedi" olarak işaretler — SİLMEZ.

    Claim üretmiş bir gözlem elenmez: o zaten değerlendirilmiş ve grafta bir karşılığı var;
    onu "elendi" diye işaretlemek kaydın geçmişini yanlış anlatırdı. Bulunamayan/atlanan
    id'ler sessizce yutulmuyor, `skipped` içinde dönüyor."""
    ids = [i for i in dict.fromkeys(payload.observation_ids) if i]
    if not ids:
        return ObservationDismissResult(dismissed=0, skipped=[])
    # "Claim üretmemiş" kontrolü ile işaretleme arasına bir promote girerse, gözlem hem
    # elenmiş hem claim üretmiş olarak kalırdı (kuyruk sayaçları bozulur).
    with graph_lock:
        return _dismiss(conn, ids, payload)


def _dismiss(conn, ids: list[str], payload: ObservationDismiss) -> ObservationDismissResult:
    rows = fetch_all(
        conn.execute(
            "MATCH (o:Observation) WHERE o.id IN $ids "
            "OPTIONAL MATCH (o)-[:PRODUCED]->(c:Claim) "
            "RETURN o.id AS id, o.promoted AS promoted, c.id AS claim_id",
            {"ids": ids},
        )
    )
    found = {row["id"]: row for row in rows}
    eligible = [i for i in ids if i in found and not found[i]["claim_id"] and not found[i]["promoted"]]
    kept = set(eligible)
    skipped = [i for i in ids if i not in kept]

    if eligible:
        conn.execute(
            "MATCH (o:Observation) WHERE o.id IN $ids "
            "SET o.dismissed = true, o.dismissed_at = $now, o.dismiss_reason = $reason",
            {
                "ids": eligible,
                "now": datetime.now(timezone.utc),
                "reason": (payload.reason or "").strip() or None,
            },
        )
    return ObservationDismissResult(dismissed=len(eligible), skipped=skipped)


def undismiss(conn, observation_ids: list[str]) -> ObservationDismissResult:
    """Elemeyi geri alır — gözlem kuyruğa döner.

    Geri dönüşü olmayan bir toplu işlem kullanılmaz; kuyruğu eritmenin önündeki asıl engel
    "yanlış seçersem ne olur" tereddüdü olurdu."""
    ids = [i for i in dict.fromkeys(observation_ids) if i]
    if not ids:
        return ObservationDismissResult(dismissed=0, skipped=[])
    rows = fetch_all(
        conn.execute(
            "MATCH (o:Observation) WHERE o.id IN $ids AND o.dismissed = true RETURN o.id AS id",
            {"ids": ids},
        )
    )
    eligible = [row["id"] for row in rows]
    if eligible:
        conn.execute(
            "MATCH (o:Observation) WHERE o.id IN $ids "
            "SET o.dismissed = false, o.dismissed_at = NULL, o.dismiss_reason = NULL, o.restored_at = $now",
            {"ids": eligible, "now": datetime.now(timezone.utc)},
        )
    return ObservationDismissResult(
        dismissed=len(eligible), skipped=[i for i in ids if i not in eligible]
    )
