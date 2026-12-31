"""2026-12-31: arayüzü yanıltan dört değerlendirme hatası (sinyal sırası, NATO kodu, yanlış
doğrulama çiftleri, çelişkinin puana etkisi)."""
from types import SimpleNamespace

from app import admiralty, triage
from app.models import QueueStats, SignalReason


def _item(name: str, weights: list[float], minute: int):
    from datetime import datetime, timedelta, timezone

    total = round(sum(weights), 3)
    return SimpleNamespace(
        id=name, host=f"{name}.example", signal_total=total, signal_score=min(total, 1.0), prior_decision=None,
        signal_reasons=[SignalReason(code="KNOWN_ENTITY", text="", weight=w) for w in weights],
        matched_entities=[], story_id=name,
        created_at=datetime(2026, 12, 31, tzinfo=timezone.utc) + timedelta(minutes=minute),
    )


def test_strong_signals_keep_their_order(monkeypatch):
    """1,16 daha yeni, 1,42 daha eski: ikisi de 1,00'de kırpılınca zayıf olan öne geçiyordu."""
    weak, strong, below = _item("zayif", [0.40, 0.76], 9), _item("guclu", [0.40, 1.02], 1), _item("alt", [0.45], 5)
    assert [i.id for i in triage._shortlist([weak, below, strong])] == ["guclu", "zayif", "alt"]

    stats = QueueStats(pending=3, dismissed=0, evaluated=0, total=3, high_signal=3, noise=0)
    monkeypatch.setattr(triage, "_scored_queue", lambda conn: ([weak, below, strong], stats))
    monkeypatch.setattr(triage, "ObservationQueue", lambda **kw: kw)
    assert [i.id for i in triage.build_queue(None)["items"]] == ["guclu", "zayif", "alt"]


def test_queue_exposes_unclamped_total(client, make_entity):
    a, b = make_entity("Zorlukule Tersanesi"), make_entity("Pusatlı Römork")
    inv = client.post("/investigations", json={"title": "Tersane", "research_question": "?"}).json()
    for e in (a, b):
        client.put(f"/investigations/{inv['id']}/entities/{e['id']}")
        client.post("/monitors", json={"target_type": "Entity", "target_id": e["id"]})
    client.post(f"/investigations/{inv['id']}/transition", json={"to_status": "ACTIVE"})
    obs = client.post("/observations", json={"raw_content": "Zorlukule Tersanesi ile Pusatlı Römork anlaştı"}).json()
    items = client.get("/observations/queue", params={"limit": 500}).json()["items"]
    item = next(i for i in items if i["id"] == obs["id"])
    assert item["signal_score"] == 1.0
    assert item["signal_total"] == round(sum(r["weight"] for r in item["signal_reasons"]), 3) > 1.0


def test_nato_code_follows_independent_corroboration():
    assert admiralty.code(0.8, "SUPPORTED", independent=True)["basis"].startswith("Bağımsız kaynak doğruluyor")
    assert admiralty.code(0.8, "SUPPORTED", independent=False)["basis"] == "Kanıtlı, bağımsız doğrulaması yok"
    # Puan kanıtla ve aynı kökten gelen doğrulamayla da eşiği geçer: "teyitli" değildir.
    assert admiralty.code(0.95, "CORROBORATED", independent=False)["code"] == "A2"
    # Güvenilirliği düşük kaynağın bağımsız doğrulanan iddiası "tek kaynak" değildir.
    assert admiralty.code(0.5, "REPORTED", independent=True)["code"] == "D2"


def test_grade_endpoint_sees_independent_source(client, make_source, make_claim):
    first, second = make_source(reliability=0.8), make_source(reliability=0.8)
    claim = make_claim(first["id"])
    assert client.get(f"/claims/{claim['id']}/grade").json()["code"] == "B3"
    make_claim(second["id"], corroborates=[claim["id"]])
    grade = client.get(f"/claims/{claim['id']}/grade").json()
    assert grade["code"] == "B2" and "Bağımsız kaynak doğruluyor" in grade["basis"]


def test_shared_subject_alone_is_not_corroboration(client, make_entity, make_source, make_claim):
    """Aynı liman hakkında iki ayrı karar birbirini doğrulamaz; aynı kesintinin iki haberi doğrular."""
    make_entity("Çatalburun Limanı")
    one, two = make_source("Çatal Postası"), make_source("Burun Ajansı")
    denial = make_claim(one["id"], "Çatalburun Limanı: hiçbir ödeme yapılmadı. İşletme iddiaları açıkladı.")
    audit = make_claim(two["id"], "Çatalburun Limanı'nın denetim takvimi belli oldu. Koordinasyon kararı açıkladı.")
    outage = make_claim(one["id"], "Çatalburun Limanı'nda vinç ekranları karardı, elleçleme durduruldu.")
    second = make_claim(two["id"], "Vinç arızası büyüdü: Çatalburun Limanı elleçleme yapamıyor, ekranları kapalı.")
    pairs = {
        frozenset((c["claim_a"]["id"], c["claim_b"]["id"]))
        for c in client.get("/claims/corroboration/candidates", params={"limit": 500}).json()
        if c["kind"] == "CORROBORATION"
    }
    assert frozenset((denial["id"], audit["id"])) not in pairs
    assert frozenset((outage["id"], second["id"])) in pairs


def test_shared_subject_alone_does_not_suggest_an_observation(client, make_entity, make_source, make_claim):
    make_entity("Kızılkaya Barajı")
    src = make_source("Baraj Postası")
    claim = make_claim(src["id"], "Kızılkaya Barajı kapakları gece açıldı, vadi boşaltıldı.")
    noise = client.post("/observations", json={
        "raw_content": "Kızılkaya Barajı müdürü emekli oldu; Kızılkaya Barajı'nda tören düzenlendi, pasta kesildi."}).json()
    real = client.post("/observations", json={
        "raw_content": "Kızılkaya Barajı'nda kapakları açan ekip konuştu: vadi gece boyunca boşaltıldı."}).json()
    got = {c["observation_id"] for c in client.get(
        "/claims/corroboration/observation-candidates", params={"claim_id": claim["id"]}).json() if c["kind"] == "CORROBORATION"}
    assert real["id"] in got and noise["id"] not in got


def test_contradiction_changes_state_not_score(client, make_source, make_claim):
    """Çelişki penceresinin metni buna dayanır: durum değişir, puan değişmez."""
    a, b = make_claim(make_source()["id"]), make_claim(make_source()["id"])
    client.post(f"/claims/{a['id']}/contradicts", json={"other_claim_id": b["id"]})
    for before in (a, b):
        after = client.get(f"/claims/{before['id']}").json()
        assert after["knowledge_state"] == "CONTRADICTED"
        assert after["confidence"] == before["confidence"]


def test_basis_matches_explain_and_follows_writes(client, make_source, make_claim):
    """Toplu döküm tek iddianın hesabıyla aynı olmalı ve yeni bağdan sonra eskimemeli."""
    first = make_claim(make_source(reliability=0.7)["id"])

    def basis(cid):
        return next(b for b in client.get("/claims/basis").json() if b["claim_id"] == cid)

    assert basis(first["id"])["parts"] == {"source_quality": 0.28, "independence": 0.0, "evidence": 0.0, "corroboration": 0.0}

    second = make_claim(make_source(reliability=0.9)["id"], corroborates=[first["id"]])
    row, explain = basis(first["id"]), client.get(f"/claims/{first['id']}/explain").json()
    assert row["corroborated_by"] == [second["id"]]
    assert row["confidence"] == explain["confidence"]
    assert row["parts"] == {k: round(explain[k] * w, 4) for k, w in explain["weights"].items()}
    assert abs(sum(row["parts"].values()) - row["confidence"]) < 0.001


def test_graph_edges_carry_relation_confidence(client, make_entity):
    a, b = make_entity(), make_entity()
    client.post(f"/entities/{a['id']}/relations", json={"to_entity_id": b["id"], "relation_type": "sahibi", "confidence": 0.7})
    edge = next(e for e in client.get("/entities/relations/graph").json()["edges"] if e["source"] == a["id"])
    assert edge["confidence"] == 0.7
