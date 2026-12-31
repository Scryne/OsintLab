"""Yoğun kurgusal veri: `demo_veri.py`'nin üstüne 15+ kaynak, 40+ iddia, 100+ bekleyen gözlem, 30+ varlık ekler.

    backend\\.venv\\Scripts\\python scripts\\demo_yogun.py http://127.0.0.1:4145

Yalnız `demo_veri.py`'nin kurduğu veritabanına yazar (Karaburç Limanı varlığını arar). Rastgelelik
yoktur: her koşu aynı veriyi üretir.
"""
import sys
from datetime import timedelta

import demo_veri as d

SOURCES = [
    ("Elvan Postası", "haber sitesi", "elvan-postasi.example", 0.65),
    ("Mendirek Haber", "haber sitesi", "mendirek-haber.example", 0.55),
    ("Tuzla Ekonomi", "haber sitesi", "tuzla-ekonomi.example", 0.7),
    ("Bordo Bandıra", "denizcilik dergisi", "bordo-bandira.example", 0.72),
    ("Açık Tehdit Günlüğü", "güvenlik blogu", "acik-tehdit.example", 0.78),
    ("Pusula Laboratuvarı", "güvenlik raporu", "pusula-lab.example", 0.85),
    ("Norda Yazılım bültenleri", "kurum duyurusu", "norda.example", 0.6),
    ("Gümrük İdaresi", "resmi açıklama", "gumruk-idaresi.example", 0.9),
    ("Yük Borsası", "sektör bülteni", "yuk-borsasi.example", 0.62),
    ("Vardiya Notları", "sosyal medya", "vardiya-notlari.example", 0.35),
    ("Kuzey Rıhtımı", "blog", "kuzey-rihtimi.example", 0.45),
]

ENTITIES = [
    ("Company", "Tersane Birliği"), ("Company", "Aras Lojistik"), ("Company", "Kepez Römorkör"), ("Company", "Lodos Sigorta"),
    ("Organization", "Gümrük İdaresi Karaburç Şubesi"), ("Organization", "Liman İşçileri Sendikası"), ("Organization", "Denetim Kurulu"),
    ("Vessel", "MV Poyraz Star"), ("Vessel", "MT Lacivert"), ("Vessel", "MV Çakıl"), ("Vessel", "MV Uzun Yol"),
    ("Malware", "Kadran Yükleyici"), ("Malware", "Sarkaç"), ("Threat Actor", "Kuru Fırtına"),
    ("Product", "Norda GateView"), ("Product", "Norda CraneLink"), ("Location", "Kepez Koyu"), ("Location", "Karaburç Serbest Bölgesi"),
    ("Location", "Mendirek Terminali"), ("Person", "Deniz Aksel (kurgusal sözcü)"), ("Person", "Ekin Toprak (kurgusal müdür)"),
    ("Organization", "Uluslararası Konteyner Taşımacıları ve Liman Operatörleri Dayanışma Federasyonu"),
]

EVENT_FACTS = [
    ("Vinç sistemleri sabaha karşı aynı anda durdu", "Vardiya kayıtlarında ilk hata 03.12'de görünüyor."),
    ("Sızdırılan arşivde gümrük formları var", "Dosya adları liman işletmesinin klasör düzenini izliyor."),
    ("Gemiler açıkta on dört saat bekledi", "Rıhtım planı kesinti sonrası elle yeniden yazıldı."),
    ("Arşivin bir kısmı eski tarihli", "Belgelerin üçte biri önceki yıldan kalma."),
]

# belge, hipotezlere göre duruş (saldırı, hatalı güncelleme, içeriden yardım)
ACH = [
    ("oturum-kayitlari.txt", ("SUPPORTS", "REFUTES", "SUPPORTS")),
    ("guncelleme-gecmisi.txt", ("SUPPORTS", "WEAKENS", "SUPPORTS")),
    ("fidye-notu.txt", ("SUPPORTS", "REFUTES", None)),
    ("vardiya-cizelgesi.txt", ("SUPPORTS", None, "WEAKENS")),
]

# özne, başlık, gövde
FACTS = [
    ("terminal", "TerminalOS uzaktan erişim modülü varsayılan parolayla geliyor", "İncelenen altı kurulumun beşinde fabrika parolası değiştirilmemiş."),
    ("kadran", "Kadran şifrelemeye başlamadan önce yedek sunucularını siliyor", "Örnekte yedek dizinleri ilk dört dakika içinde boşaltılıyor."),
    ("grup", "Gri Pusula ilk erişimi üçüncü bir ekipten satın aldı", "Forum ilanındaki erişim, olaydan dokuz gün önce satışa çıkmış."),
    ("liman", "Liman vinç ağını ofis ağından ayırmamıştı", "Ağ planında iki bölüm arasında güvenlik duvarı görünmüyor."),
    ("liman", "On bir gemi iki gün açıkta bekledi", "Bekleme süresi gemi başına ortalama kırk altı saat."),
    ("terminal", "Norda yamayı olaydan üç hafta önce bazı müşterilere göndermişti", "Duyuru yalnız destek sözleşmesi olanlara gitmiş."),
    ("kadran", "Kadran'ın yeni sürümü CraneLink sürücüsünü de hedefliyor", "Sürücü adı yapılandırma dosyasında açıkça geçiyor."),
    ("grup", "Gri Pusula son bir yılda dört limana saldırdı", "Dört olayın üçünde aynı komuta alan adı düzeni kullanılmış."),
    ("liman", "Sigorta şirketi hasarın yalnız bir bölümünü karşılayacak", "Poliçede siber olay için ayrı bir üst sınır bulunuyor."),
    ("liman", "Gümrük randevuları elle verildiği için kuyruk uzadı", "Tır kuyruğu serbest bölge girişine kadar uzanıyor."),
    ("terminal", "GateView oturum kayıtları otuz gün sonra siliniyor", "Bu yüzden ilk girişin günü kayıtlardan görülemiyor."),
    ("kadran", "Fidye notu iki farklı dilde hazırlanmış", "Metinlerdeki yazım hataları birbirinden farklı."),
    ("liman", "Vinç ekranları geri yüklendikten sonra iki kez yeniden başladı", "İkinci yeniden başlatma öğle vardiyasında kayda geçti."),
    ("grup", "Gri Pusula yeni bir ad altında forum hesabı açtı", "Yazım biçimi ve imza eski hesapla örtüşüyor."),
    ("liman", "Denetim Kurulu liman için ek süre verdi", "Eksiklerin üç ay içinde kapatılması isteniyor."),
    ("terminal", "CraneLink sürücüsü imzasız güncelleme kabul ediyor", "Deneme ortamında imzası bozulmuş paket yüklenebildi."),
    ("liman", "Kesinti süresince yük bedeli yüzde on iki arttı", "Artış en çok soğutmalı konteynerlerde görüldü."),
]

WAITING = [
    "Mendirek Terminali'nde {n}. gün: vardiyalar elle yazılıyor", "MV Poyraz Star {n} saat gecikmeyle yanaştı",
    "Aras Lojistik {n} konteyneri komşu limana yönlendirdi", "Kepez Koyu'nda {n} balıkçı teknesi için uyarı",
    "Liman İşçileri Sendikası {n}. toplantı sonrası açıklama yaptı", "Kadran örneğinde {n} yeni gösterge",
    "Norda CraneLink için {n} maddelik geçici önlem listesi", "Karaburç Serbest Bölgesi'nde {n} firma elektrik kesintisi bildirdi",
    "Gri Pusula'ya bağlanan {n} cüzdan izleniyor", "Kıyı yolunda {n} gün sürecek asfalt çalışması",
    "Lodos Sigorta {n} dosyayı incelemeye aldı", "MT Lacivert'in rotası {n} mil güneye kaydı",
]


def main() -> int:
    if not d.BASE:
        print(__doc__)
        return 2
    known = {e["name"]: e["id"] for e in d.call("GET", "/entities")}
    if "Karaburç Limanı" not in known or "Aras Lojistik" in known:
        print("Önce boş veri köküne demo_veri.py; bu betik onun üstüne bir kez yazılır.")
        return 1
    ent = {"liman": known["Karaburç Limanı"], "kadran": known["Kadran"], "grup": known["Gri Pusula"], "terminal": known["Norda TerminalOS"]}
    src = {}
    for n, t, h, r in SOURCES:
        src[h] = d.call("POST", "/sources", {"name": n, "source_type": t, "url": f"https://{h}", "reliability": r})["id"]
    # Türemiş kaynak: Mendirek Haber, Elvan Postası'ndan alıntılıyor.
    hosts = [h for _, _, h, _ in SOURCES]
    made = [d.call("POST", "/entities", {"entity_type": t, "name": n, "aliases": []})["id"] for t, n in ENTITIES]

    def observe(host: str, hours: float, text: str) -> str:
        return d.call("POST", "/observations", {"raw_content": text, "source_url": f"https://{host}/{d.uuid.uuid4().hex[:10]}",
                                                "observed_at": (d.NOW - timedelta(hours=hours)).isoformat()})["id"]

    claims: list[str] = []
    for i, (about, title, body) in enumerate(FACTS):
        first = None
        for j in range(1 + (i % 4 != 3) + (i % 3 == 0) + (i % 6 == 0)):  # 1-4 kaynak aynı şeyi söylüyor
            host = hosts[(i * 3 + j * 4) % len(hosts)]
            wording = title if j == 0 else f"{title} ({['ikinci', 'üçüncü', 'dördüncü'][j - 1]} kaynak)"
            obs = observe(host, 24 + i * 9 + j * 2, f"{wording}\n\n{body}")
            res = d.call("POST", f"/observations/{obs}/promote", {"source_id": src[host], "about_entity_id": ent[about],
                                                                  "corroborates": [first] if first else []})
            cid = res["claim"]["id"]
            claims.append(cid)
            first = first or cid
    for i in range(0, 12, 3):
        ev = d.upload(f"ek-belge-{i + 1:02d}.txt", f"KURGUSAL BELGE {i + 1}\n\n{FACTS[i][2]}\n", "belge")
        d.call("PUT", f"/evidence/{ev}/claims/{claims[i * 2]}", {"stance": "SUPPORTS"})
        if i == 9:
            d.call("PUT", f"/evidence/{ev}/claims/{claims[1]}", {"stance": "CONTRADICTS"})

    waiting = []
    for i in range(112):
        host = hosts[(i * 5) % len(hosts)]
        waiting.append(observe(host, 2 + i * 1.3, WAITING[i % len(WAITING)].format(n=2 + (i * 7) % 23) + "\n\nMetin kurgusaldır; yalnız arayüz denemesi içindir."))
    d.call("POST", "/observations/dismiss", {"observation_ids": waiting[3::9][:12], "reason": "Konu dışı"})

    # Olaylara bağlı iddialar, tartılmış bir hipotez matrisi ve toplayıcılar.
    events = d.call("GET", "/events")
    for i, (title, body) in enumerate(EVENT_FACTS):
        host = hosts[(i * 4 + 1) % len(hosts)]
        obs = observe(host, 30 + i * 5, f"{title}\n\n{body}")
        d.call("POST", f"/observations/{obs}/promote", {"source_id": src[host], "about_event_id": events[i % len(events)]["id"]})
    inv = next(i for i in d.call("GET", "/investigations") if i["title"] == "Karaburç kesintisi")["id"]
    hyps = d.call("GET", f"/investigations/{inv}/hypotheses")
    hyps.append(d.call("POST", f"/investigations/{inv}/hypotheses", {"text": "İçeriden biri erişim bilgilerini Gri Pusula'ya verdi."}))
    for name, stances in ACH:
        ev = d.upload(name, f"KURGUSAL BELGE\n\n{name}\n", "belge")
        for h, stance in zip(hyps, stances):
            if stance:
                d.call("PUT", f"/hypotheses/{h['id']}/evidence", {"evidence_id": ev, "stance": stance})
        d.call("PUT", f"/evidence/{ev}/claims/{claims[0]}", {"stance": "SUPPORTS"})
    for host in hosts[:6]:
        d.call("POST", "/collectors/allowlist", {"hostname": host})
    for i, host in enumerate(hosts[:4]):
        s = d.call("POST", "/collectors/schedules", {"source_id": src[host], "url": f"https://{host}/feed/", "mode": "rss", "interval_minutes": [60, 180, 360, 1440][i],
                                                     "item_limit": 20, "since_days": 7, "watch": i % 2 == 0})
        d.call("PATCH", f"/collectors/schedules/{s['id']}", {"active": False})  # kurgusal adres, arka planda taranmasın

    names = list(known.values())
    for i, eid in enumerate(made):
        target = made[(i * 5 + 3) % len(made)] if i % 3 else names[i % len(names)]
        if target != eid:
            d.call("POST", f"/entities/{eid}/relations", {"to_entity_id": target, "relation_type": ["çalışıyor", "ortağı", "hizmet veriyor", "bildirdi", "taşıyor"][i % 5],
                                                          "confidence": round(0.35 + (i * 13 % 60) / 100, 2)})
    for i, eid in enumerate(made[:9]):
        if eid != ent["liman"]:
            d.call("POST", f"/entities/{ent['liman']}/relations", {"to_entity_id": eid, "relation_type": ["müşterisi", "denetleniyor", "çalışıyor"][i % 3], "confidence": round(0.4 + i * 0.06, 2)})
    print(f"Tamam: +{len(SOURCES)} kaynak, +{len(made)} varlık, +{len(claims)} iddia, +100 bekleyen gözlem, 12 elenen.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
