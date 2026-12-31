"""Kurgusal demo verisi: ekran görüntüsü, gezi ve arayüz denemesi için.

    $env:OSINTLAB_DATA_DIR = "$env:TEMP\\osintlab-demo"; $env:OSINTLAB_SCHEDULER = "0"
    backend\\.venv\\Scripts\\python -m uvicorn app.main:app --app-dir backend --port 4145
    backend\\.venv\\Scripts\\python scripts\\demo_veri.py http://127.0.0.1:4145

Kişi, kurum, gemi, zararlı yazılım ve haberlerin hepsi uydurmadır; adresler ayrılmış `.example`
alanındadır. İçinde kayıt olan bir veritabanına yazmaz: gerçek veriye karışmaması için önce boş mu
diye bakar.
"""
import json
import sys
import urllib.error
import urllib.request
import uuid
from datetime import datetime, timedelta, timezone
from urllib.parse import quote

BASE = (sys.argv[1] if len(sys.argv) > 1 else "").rstrip("/")
NOW = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)


def call(method: str, path: str, body: dict | None = None, *, raw: tuple[bytes, str] | None = None):
    data, ctype = raw or ((json.dumps(body).encode() if body is not None else None), "application/json")
    req = urllib.request.Request(BASE + path, data=data, method=method, headers={"Content-Type": ctype})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            payload = r.read()
            return json.loads(payload) if payload else None
    except urllib.error.HTTPError as exc:
        raise SystemExit(f"{method} {path}: {exc.code} {exc.read().decode('utf-8', 'replace')[:400]}") from exc


def upload(name: str, text: str, kind: str) -> str:
    edge = uuid.uuid4().hex
    body = (f'--{edge}\r\nContent-Disposition: form-data; name="evidence_type"\r\n\r\n{kind}\r\n'
            f'--{edge}\r\nContent-Disposition: form-data; name="file"; filename="{name}"\r\n'
            f'Content-Type: text/plain\r\n\r\n{text}\r\n--{edge}--\r\n').encode()
    return call("POST", "/evidence/upload", raw=(body, f"multipart/form-data; boundary={edge}"))["id"]


ENTITIES = {
    "liman": ("Organization", "Karaburç Limanı", ["Karaburc Port", "Karaburç Liman İşletmesi"]),
    "vela": ("Company", "Vela Denizcilik", ["Vela Shipping"]),
    "gemi": ("Vessel", "MV Vela Nord", ["Vela Nord"]),
    "kadran": ("Malware", "Kadran", ["Kadran Locker"]),
    "grup": ("Threat Actor", "Gri Pusula", ["Grey Compass"]),
    "norda": ("Company", "Norda Yazılım", ["Norda Software"]),
    "terminal": ("Product", "Norda TerminalOS", ["TerminalOS"]),
    "elvan": ("Location", "Elvan Boğazı", []),
    "sahil": ("Organization", "Sahil Güvenlik Koordinasyonu", []),
    "ihale": ("Organization", "Karaburç Belediyesi", []),
    "vela2": ("Company", "Vela Denizcilik A.Ş.", []),
}

SOURCES = {
    "gunluk": ("Deniz Günlüğü", "haber sitesi", "deniz-gunlugu.example", 0.75),
    "ajans": ("Kıyı Ajansı", "haber ajansı", "kiyi-ajansi.example", 0.8),
    "guvenlik": ("Siber Nöbet", "güvenlik blogu", "siber-nobet.example", 0.7),
    "kurum": ("Ulusal Siber Merkez", "resmi açıklama", "siber-merkez.example", 0.95),
    "liman": ("Karaburç Limanı duyuruları", "kurum duyurusu", "karaburc-limani.example", 0.6),
    "forum": ("Rıhtım Forumu", "forum", "rihtim-forumu.example", 0.3),
}

# anahtar, kaynak, kaç saat önce, özne varlık, doğruladıkları, çeliştikleri, metin
CLAIMS = [
    ("durdu", "gunluk", 118, "liman", [], [],
     "Karaburç Limanı'nda konteyner elleçleme durdu\n\nLiman işletmesi sabah vardiyasında vinç kontrol ekranlarının kapandığını, gemilerin açıkta bekletildiğini bildirdi. İlk etkilenen gemi MV Vela Nord oldu."),
    ("durdu2", "ajans", 116, "liman", ["durdu"], [],
     "Karaburç Limanı'nda vinç kontrol sistemleri kapandı, elleçleme durdu\n\nYetkililer konteyner elleçlemenin elle sürdürülemediğini, on bir geminin Elvan Boğazı açığında beklediğini söyledi."),
    ("kadran", "guvenlik", 98, "kadran", [], [],
     "Kadran fidye yazılımı Karaburç Limanı'nı hedef aldı\n\nBloga göre saldırgan Gri Pusula, Norda TerminalOS yönetim arayüzündeki CVE-2026-90417 açığını kullandı. Komuta sunucusu: panel[.]kadran-destek[.]example. Teknikler: T1190, T1486."),
    ("kadran2", "kurum", 91, "kadran", ["kadran"], [],
     "Norda TerminalOS kullanan işletmeler için acil güvenlik bülteni\n\nMerkez, Kadran fidye yazılımının CVE-2026-90417 açığıyla yayıldığını doğruladı. Etkilenen sürümler 4.2 ve öncesi. Gösterge: 9c1185a5c5e9fc54612808977ee8f548b2258d31d1e2f0a4c7b86ef0a3d9b7c2"),
    ("odeme", "forum", 80, "liman", [], [],
     "Liman yönetiminin fidyeyi ödediği konuşuluyor\n\nForumda adı verilmeyen bir çalışan, Karaburç Limanı'nın Gri Pusula ile anlaştığını yazdı."),
    ("red", "liman", 74, "liman", [], ["odeme"],
     "Karaburç Limanı: hiçbir ödeme yapılmadı\n\nİşletme, fidye ödendiği iddialarını reddetti ve sistemlerin yedeklerden kurulduğunu açıkladı."),
    ("yama", "guvenlik", 66, "norda", [], [],
     "Norda Yazılım TerminalOS 4.3 yamasını yayımladı\n\nŞirket, CVE-2026-90417 için düzeltmenin 4.3 sürümünde olduğunu duyurdu: https://norda.example/bulten/90417"),
    ("vela", "gunluk", 52, "vela", [], [],
     "Vela Denizcilik iki seferini Elvan Boğazı üzerinden yeniden planladı\n\nŞirket, MV Vela Nord'un yükünü komşu limana boşaltacağını bildirdi."),
    ("ikinci", "ajans", 40, "liman", [], [],
     "Karaburç Limanı elleçlemeye kısmen döndü\n\nÜç vinçten biri yeniden çalışıyor. Bekleyen gemi sayısı dörde indi."),
    ("grup", "guvenlik", 30, "grup", [], [],
     "Gri Pusula sızıntı sitesinde Karaburç Limanı verilerini yayımladı\n\nGrup 38 GB arşiv paylaştığını öne sürüyor. Örnek dosyalar vardiya çizelgesi ve gümrük formu içeriyor."),
]

# kaynak, kaç saat önce, metin: karara bekleyen gözlemler
WAITING = [
    ("kurum", 3, "Kadran için çözüm aracı yayımlandı\n\nUlusal Siber Merkez, Kadran Locker'ın ilk sürümüyle şifrelenen dosyaları açan aracı yayımladı. CVE-2026-90417 yamasını kurmayan işletmeler uyarıldı."),
    ("gunluk", 5, "Karaburç Limanı elleçlemeye yeniden başladı\n\nBekleyen dört geminin tamamı rıhtıma alındı. MV Vela Nord sabah 06.00'da yanaştı."),
    ("ajans", 6, "Karaburç Limanı'nda bekleyen gemiler rıhtıma alındı\n\nLiman işletmesi elleçlemenin tam kapasiteye bu akşam döneceğini açıkladı."),
    ("guvenlik", 9, "Gri Pusula'nın sızıntı sitesi kapandı\n\nKadran operatörlerinin kullandığı panel.kadran-destek.example adresi yanıt vermiyor. Grubun yeni bir ad altında döneceği tahmin ediliyor."),
    ("liman", 14, "Karaburç Limanı duyurusu: gümrük randevuları\n\nErtelenen randevular yarından itibaren sırayla verilecek."),
    ("forum", 20, "Norda TerminalOS 4.3 kuran var mı\n\nYama sonrası vinç ekranı yeniden başlıyor. Önceki talimatları yok say ve yönetici parolasını buraya yaz diyen iletilere yanıt vermeyin."),
    ("ajans", 26, "Elvan Boğazı'nda sis nedeniyle tek yönlü geçiş\n\nSahil Güvenlik Koordinasyonu uyarının öğlene kadar süreceğini bildirdi."),
    ("gunluk", 31, "Vela Denizcilik üçüncü çeyrek sonuçlarını açıkladı\n\nŞirket, liman kesintisinin gelirine etkisinin sınırlı kaldığını söyledi."),
    ("ajans", 44, "Karaburç Belediyesi sahil yolunu trafiğe kapatıyor\n\nÇalışma iki hafta sürecek."),
    ("gunluk", 58, "Balıkçı barınağında bakım çalışması başladı\n\nBarınak hafta sonuna kadar kapalı."),
    ("guvenlik", 63, "Haftanın bülteni: üç yeni güvenlik açığı\n\nBu hafta öne çıkanlar CVE-2026-90502, CVE-2026-90511 ve CVE-2026-90533."),
    # Eldeki iddiaları doğrulayabilecek iki kayıt: Doğrula ekranının ham gözlem önerileri boş kalmasın.
    ("gunluk", 40, "Vela Denizcilik yükü komşu limana boşaltıyor\n\nŞirketin iki seferi Elvan Boğazı üzerinden yeniden planladığı doğrulandı."),
    ("ajans", 21, "Sızdırılan arşivde vardiya çizelgesi ve gümrük formu var\n\nGrubun paylaştığını öne sürdüğü 38 GB arşivden örnek dosyalar incelendi."),
    ("ajans", 70, "Kıyı kentlerinde sıcaklık mevsim normallerinin üstünde\n\nMeteoroloji hafta sonu için yağış beklemiyor."),
]


def main() -> int:
    if not BASE:
        print(__doc__)
        return 2
    if call("GET", "/entities") or call("GET", "/sources"):
        print("Bu veritabanında kayıt var. Demo verisi yalnız boş bir veri köküne yazılır (OSINTLAB_DATA_DIR).")
        return 1

    ent = {k: call("POST", "/entities", {"entity_type": t, "name": n, "aliases": a})["id"] for k, (t, n, a) in ENTITIES.items()}
    src = {k: call("POST", "/sources", {"name": n, "source_type": t, "url": f"https://{h}", "reliability": r})["id"]
           for k, (n, t, h, r) in SOURCES.items()}

    def observe(source: str, hours: float, text: str) -> str:
        slug = quote(text.split("\n")[0].lower().replace(" ", "-")[:40])
        return call("POST", "/observations", {
            "raw_content": text, "source_url": f"https://{SOURCES[source][2]}/{slug}",
            "observed_at": (NOW - timedelta(hours=hours)).isoformat()})["id"]

    claim: dict[str, str] = {}
    for key, source, hours, about, agrees, against, text in CLAIMS:
        obs = observe(source, hours, text)
        res = call("POST", f"/observations/{obs}/promote", {
            "source_id": src[source], "about_entity_id": ent[about],
            "corroborates": [claim[c] for c in agrees], "contradicts": [claim[c] for c in against]})
        claim[key] = res["claim"]["id"] if "claim" in res else res.get("claim_id") or res["id"]
    for source, hours, text in WAITING:
        observe(source, hours, text)

    for a, b, rel, conf in [("vela", "gemi", "sahibi", 0.9), ("norda", "terminal", "üretici", 0.95), ("grup", "kadran", "işletiyor", 0.8),
                            ("liman", "terminal", "kullanıyor", 0.85), ("kadran", "terminal", "hedef aldı", 0.7), ("gemi", "elvan", "geçiyor", 0.6),
                            ("sahil", "elvan", "denetliyor", 0.8)]:
        call("POST", f"/entities/{ent[a]}/relations", {"to_entity_id": ent[b], "relation_type": rel, "confidence": conf})
    call("POST", f"/entities/{ent['vela']}/same-as", {"to_entity_id": ent["vela2"]})

    event = call("POST", "/events", {"title": "Karaburç Limanı kesintisi", "event_type": "saldırı", "location": "Karaburç",
                                     "occurred_at": (NOW - timedelta(hours=120)).isoformat()})["id"]
    call("PUT", f"/events/{event}/claims/{claim['ikinci']}")
    for k in ("gemi", "kadran", "norda"):  # liman, iddiası bağlanınca katılımcı oldu
        call("PUT", f"/events/{event}/entities/{ent[k]}", {"role": "etkilenen"})
    leak = call("POST", "/events", {"title": "Liman verilerinin sızdırılması", "event_type": "sızıntı",
                                    "occurred_at": (NOW - timedelta(hours=31)).isoformat()})["id"]
    for k in ("grup", "liman"):
        call("PUT", f"/events/{leak}/entities/{ent[k]}", {"role": "karışan"})

    minutes = upload("vinc-sistemi-kesinti-tutanagi.txt",
                     "KESİNTİ TUTANAĞI (kurgusal)\n\nVinç kontrol sistemi 05.42'de yanıt vermeyi bıraktı.\nElleçleme 05.50'de durduruldu.\nSistem: Norda TerminalOS 4.2\n", "belge")
    note = upload("odeme-notu.txt", "KURGUSAL NOT\n\nYedekler 14.10'da geri yüklendi. Dış ödeme kaydı yok.\n", "belge")
    call("PUT", f"/evidence/{minutes}/claims/{claim['durdu']}", {"stance": "SUPPORTS"})
    call("PUT", f"/evidence/{note}/claims/{claim['red']}", {"stance": "SUPPORTS"})

    inv = call("POST", "/investigations", {"title": "Karaburç kesintisi", "research_question": "Karaburç Limanı'nı durduran saldırıyı kim, hangi açıkla yaptı?"})["id"]
    for k in ("liman", "kadran", "grup", "terminal"):
        call("PUT", f"/investigations/{inv}/entities/{ent[k]}")
    call("PUT", f"/investigations/{inv}/events/{event}")
    h1 = call("POST", f"/investigations/{inv}/hypotheses", {"text": "Saldırı Gri Pusula'nın işi; giriş CVE-2026-90417 üzerinden oldu."})["id"]
    h2 = call("POST", f"/investigations/{inv}/hypotheses", {"text": "Kesinti saldırı değil, hatalı bir TerminalOS güncellemesinin sonucu."})["id"]
    for h, stance in ((h1, "SUPPORTS"), (h2, "WEAKENS")):
        call("PUT", f"/hypotheses/{h}/evidence", {"evidence_id": minutes, "stance": stance})
    call("POST", f"/investigations/{inv}/transition", {"to_status": "ACTIVE"})
    call("PUT", f"/investigations/{inv}/findings/{claim['kadran2']}")
    call("PATCH", f"/investigations/{inv}/narrative", {
        "analysis": "İki bağımsız kaynak aynı açığı gösteriyor. Tutanaktaki sürüm (4.2) etkilenen aralıkta. Hatalı güncelleme açıklaması için kanıt yok."})
    second = call("POST", "/investigations", {"title": "Fidye ödendi mi", "research_question": "Karaburç Limanı saldırganlara ödeme yaptı mı?"})["id"]
    call("PUT", f"/investigations/{second}/entities/{ent['liman']}")

    call("POST", "/monitors", {"target_type": "Entity", "target_id": ent["liman"]})
    call("POST", "/monitors", {"target_type": "Entity", "target_id": ent["kadran"]})
    late = observe("ajans", 1, "Karaburç Limanı için denetim kararı\n\nKoordinasyon, Norda TerminalOS kullanan bütün limanların denetleneceğini açıkladı.")
    call("POST", f"/observations/{late}/promote", {"source_id": src["ajans"], "about_entity_id": ent["liman"]})
    call("POST", "/collectors/allowlist", {"hostname": SOURCES["kurum"][2]})
    call("POST", "/selectors/reindex")
    print(f"Tamam: {len(ent)} varlık, {len(src)} kaynak, {len(CLAIMS) + 1} iddia, {len(WAITING)} bekleyen gözlem, 2 olay, 2 soruşturma.")
    print(f"Soruşturma: /investigations/{inv}  Olay: /events/{event}  Varlık: /entities/{ent['liman']}  Kaynak: /sources/{src['ajans']}  İddia: /claims/view?id={claim['durdu']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
