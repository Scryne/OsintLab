"""2026-12-30 denetiminde bulunan hataların regresyon testleri (docs/denetim-2026-12-30.md)."""
import io
import re
import threading
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest

from app import aging, archive, docint, entityextract, pivot, report, scanning, stixexport, vault
from app.enrichment import engine
from app.enrichment.base import PASSIVE, Module, Result
from app.labels import INBOX_TYPE_LABELS, INVESTIGATION_LABELS
from app.models import INBOX_ITEM_TYPES, INVESTIGATION_STATUSES
from app.routers import monitors
from app.textfold import fold


def _upload(client, text: str) -> str:
    r = client.post("/evidence/upload", files={"file": (f"{uuid.uuid4().hex}.txt", text.encode())},
                    data={"evidence_type": "belge"})
    assert r.status_code == 201, r.text
    return r.json()["id"]


# --- Türkçe harf -----------------------------------------------------------------

def test_fold_keeps_length_and_joins_dotted_and_dotless():
    text = "İSTANBUL Isparta ılık"
    assert len(fold(text)) == len(text)
    assert fold("İstanbul") == fold("istanbul") == fold("ISTANBUL")


@pytest.mark.parametrize("query", ["istanbul", "İSTANBUL", "ISTANBUL"])
def test_search_finds_turkish_names_in_any_case(client, make_entity, query):
    tail = uuid.uuid4().hex[:6]
    entity = make_entity(name=f"İstanbul Limanı {tail}")
    hits = client.get("/search", params={"q": f"{query} limanı {tail}"}).json()
    assert entity["id"] in str(hits)


# --- Kuyruk ----------------------------------------------------------------------

def test_restored_observation_is_not_aged_out_again(client, conn):
    obs = client.post("/observations", json={"raw_content": f"Yerel duyuru {uuid.uuid4().hex}",
                                             "source_url": "https://ornek.test/a"}).json()["id"]
    conn.execute("MATCH (o:Observation {id: $id}) SET o.created_at = $at",
                 {"id": obs, "at": datetime.now(timezone.utc) - timedelta(days=60)})
    state = lambda: client.get(f"/observations/{obs}").json()["dismissed"]  # noqa: E731
    aging.age_out(conn)
    assert state() is True
    client.post("/observations/undismiss", json={"observation_ids": [obs]})
    aging.age_out(conn)
    assert state() is False, "geri alınan gözlem bir sonraki turda yeniden elendi"
    # Süre geri alma anından yeniden işler; muafiyet sonsuz değil.
    conn.execute("MATCH (o:Observation {id: $id}) SET o.restored_at = $at",
                 {"id": obs, "at": datetime.now(timezone.utc) - timedelta(days=60)})
    aging.age_out(conn)
    assert state() is True


# --- Kanıt duruşu ----------------------------------------------------------------

def test_evidence_has_one_stance_per_claim(client, make_source, make_claim):
    claim, ev = make_claim(make_source()["id"]), _upload(client, uuid.uuid4().hex)
    link = lambda stance: client.put(f"/evidence/{ev}/claims/{claim['id']}", json={"stance": stance})  # noqa: E731
    first = link("SUPPORTS")
    assert first.status_code < 300, first.text
    assert link("SUPPORTS").status_code == 409
    assert link("CONTRADICTS").status_code < 300
    explain = client.get(f"/claims/{claim['id']}/explain").json()
    assert explain["evidence"] == 0, "duruş değişince eski destek bağı kaldı"


def test_claim_rejects_evidence_on_both_sides(client, make_source):
    ev = _upload(client, uuid.uuid4().hex)
    body = {"text": "iki yüzlü", "source_id": make_source()["id"], "evidence_ids": [ev], "contradicting_evidence_ids": [ev]}
    assert client.post("/claims", json=body).status_code == 422


def test_same_file_uploaded_in_parallel_becomes_one_evidence(client):
    data, codes = uuid.uuid4().hex.encode(), []

    def send():
        r = client.post("/evidence/upload", files={"file": ("a.txt", data)}, data={"evidence_type": "belge"})
        codes.append(r.status_code)

    threads = [threading.Thread(target=send) for _ in range(4)]
    [t.start() for t in threads]
    [t.join() for t in threads]
    assert sorted(codes) == [201, 409, 409, 409]


def test_parallel_same_as_suggestions_create_one_record(client, make_entity):
    a, b, codes = make_entity(), make_entity(), []

    def send():
        r = client.post(f"/entities/{a['id']}/same-as", json={"to_entity_id": b["id"]})
        codes.append(r.status_code)

    threads = [threading.Thread(target=send) for _ in range(4)]
    [t.start() for t in threads]
    [t.join() for t in threads]
    assert sum(c < 300 for c in codes) == 1, codes


# --- Olay ------------------------------------------------------------------------

def test_event_date_and_place_can_be_cleared(client, make_event):
    ev = make_event()
    url = f"/events/{ev['id']}"
    client.patch(url, json={"occurred_at": "2026-01-01T00:00:00Z", "location": "Ankara"})
    body = client.patch(url, json={"occurred_at": None, "title": None}).json()
    assert body["occurred_at"] is None and body["location"] == "Ankara" and body["title"] == ev["title"]


# --- Köken zinciri ---------------------------------------------------------------

def test_lineage_change_refreshes_whole_chain_and_neighbours(client, make_source, make_claim):
    root, mid, leaf, other = (make_source() for _ in range(4))
    client.post(f"/sources/{leaf['id']}/derived-from", json={"upstream_source_id": mid["id"]})
    base = make_claim(root["id"])
    neighbour = make_claim(leaf["id"], corroborates=[base["id"]])
    score = lambda c: client.get(f"/claims/{c['id']}").json()["confidence"]  # noqa: E731
    before = score(base), score(neighbour)
    client.post(f"/sources/{mid['id']}/derived-from", json={"upstream_source_id": root["id"]})
    linked = score(base), score(neighbour)
    assert linked[0] < before[0] and linked[1] < before[1], "zincirin ucundaki iddia bayat kaldı"
    client.delete(f"/sources/{mid['id']}/derived-from/{root['id']}")
    assert (score(base), score(neighbour)) == before


def test_detected_lineage_follows_publication_order(client, make_source, make_claim):
    text = " ".join(f"kelime{i}" for i in range(60))
    late_src, early_src = make_source(), make_source()
    # Geç yayımlanan ÖNCE işlendi: yön kayıt sırasından değil yayın tarihinden çıkmalı.
    late = make_claim(late_src["id"], text, valid_from="2026-03-02T00:00:00Z")
    early = make_claim(early_src["id"], text, valid_from="2026-03-01T00:00:00Z")
    r = client.post("/sources/lineage/detect", json={"claim_id_a": late["id"], "claim_id_b": early["id"]})
    assert r.status_code == 200, r.text
    assert r.json()["downstream_source_id"] == late_src["id"]


# --- Bozuk kayıt tek kartı etkiler ------------------------------------------------

def test_broken_inbox_detail_does_not_break_the_list():
    row = {"id": "x", "item_type": "NEW_EVENT", "priority": "LOW", "status": "NEW", "title": "Yeni claim: Başlık",
           "detail": "{yarım", "target_type": "Entity", "target_id": "y", "created_at": datetime.now(timezone.utc),
           "monitor_id": None, "actioned_at": None}
    item = monitors._row_to_inbox_item(row)
    assert item.detail == {} and item.title == "Yeni iddia: Başlık"


def test_preview_of_truncated_image_is_422(client):
    from PIL import Image

    buf = io.BytesIO()
    Image.effect_noise((200, 200), 50).convert("RGB").save(buf, "PNG")
    r = client.post("/evidence/upload", files={"file": ("yarim.png", buf.getvalue()[:900] + uuid.uuid4().bytes)},
                    data={"evidence_type": "fotoğraf"})
    preview = client.get(f"/evidence/{r.json()['id']}/media/preview")
    assert preview.status_code in (404, 415, 422)


# --- Rapor ve dışa aktarma --------------------------------------------------------

def test_report_download_with_turkish_title(client, make_investigation):
    inv = make_investigation("İhale şüphesi: Iğdır")
    r = client.get(f"/investigations/{inv['id']}/report", params={"format": "md", "download": "true"})
    assert r.status_code == 200, r.text
    header = r.headers["content-disposition"]
    assert "filename*=UTF-8''" in header and "%C5%9F" in header
    assert "Durum: Açık" in r.text and "OPEN" not in r.text


def test_report_escapes_headings_and_table_cells():
    assert "|" not in report._cell("a|b")
    assert report.attachment("çığ.md").startswith('attachment; filename="cig.md"')


def test_csv_neutralises_formulas():
    out = stixexport.to_csv([{"id": "x", "kind": "domain", "value": '=HYPERLINK("x")', "origin": "manual", "note": "a\r\nb"}])
    assert "'=HYPERLINK" in out and "a b" in out


# --- İzin listesi ----------------------------------------------------------------

@pytest.mark.parametrize("host", ["yerel", "127.0.0.1", "bosluk var.com", "-a.com", "a..b", "x" * 70 + ".com"])
def test_allowlist_rejects_bad_hostnames(client, host):
    r = client.post("/collectors/allowlist", json={"hostname": host})
    assert r.status_code == 422, r.text


def test_allowlist_accepts_url_form(client):
    r = client.post("/collectors/allowlist", json={"hostname": "https://Feeds.Ornek.com/rss"})
    assert r.status_code < 300 and "feeds.ornek.com" in r.text
    client.delete("/collectors/allowlist/feeds.ornek.com")


# --- Zenginleştirme ---------------------------------------------------------------

def test_run_is_closed_when_the_result_cannot_be_stored(client, conn, monkeypatch):
    sid = client.post("/selectors", json={"kind": "domain", "value": f"t{uuid.uuid4().hex[:8]}.com"}).json()["id"]
    name = "disk-dolu"
    monkeypatch.setitem(engine.REGISTRY, name, Module(
        name, "x", "x", "x", "selector", ("domain",), PASSIVE, frozenset(), lambda ctx, target: Result({"ok": True})))
    monkeypatch.setattr(engine, "_write_raw", lambda *a, **k: (_ for _ in ()).throw(OSError("disk dolu")))
    client.post("/enrichment/run", json={"module": name, "target_id": sid})
    row = conn.execute("MATCH (r:EnrichmentRun {module: $m}) RETURN r.status, r.error", {"m": name}).get_next()
    assert row[0] == "FAILED" and "disk dolu" in row[1]


# --- Seçici indeksi ---------------------------------------------------------------

def test_interrupted_reindex_keeps_the_old_index(client, conn, monkeypatch):
    client.post("/observations", json={"raw_content": "Beacon to reindex-guard[.]example seen"})
    count = lambda: conn.execute("MATCH (:Selector)-[r:SEEN_IN]->() RETURN count(r)").get_next()[0]  # noqa: E731
    before = count()
    assert before
    monkeypatch.setattr(pivot, "_rows_for", lambda *a, **k: (_ for _ in ()).throw(KeyboardInterrupt()))
    with pytest.raises(KeyboardInterrupt):
        pivot.reindex_all()
    assert count() == before


# --- Telegram arşivi --------------------------------------------------------------

PREVIEW = """<div class="tgme_widget_message_wrap"><div class="tgme_widget_message" data-post="ornekkanal/12">
<div class="tgme_widget_message_text js-message_text">{text}</div>
<a class="tgme_widget_message_date" href="https://t.me/ornekkanal/12"><time datetime="2026-01-01T00:00:00+00:00"></time></a>
</div></div>"""


def test_live_telegram_post_is_read_from_the_public_preview(monkeypatch):
    seen = []
    text = "Limanda sabah saatlerinde büyük bir patlama meydana geldi, ekipler sevk edildi"

    def fetch(url, allowlist, **kw):
        seen.append(url)
        return url, PREVIEW.format(text=text).encode(), "text/html"

    monkeypatch.setattr(archive, "safe_fetch", fetch)
    assert text in archive._live_text("https://t.me/ornekkanal/12")
    assert archive._live_text("https://t.me/ornekkanal/99") == ""  # silinmiş mesaj
    assert seen[0] == "https://t.me/s/ornekkanal/12"
    assert archive._TELEGRAM_HEADER.match("[Telegram @ornekkanal] (iletilen: Haber)")


# --- Belge ------------------------------------------------------------------------

def test_truncated_document_reports_real_page_count(monkeypatch, tmp_path):
    class Page:
        def __init__(self, text):
            self.text = text

        def extract_text(self):
            return self.text

    class Reader:
        is_encrypted, metadata = False, {}
        pages = [Page(""), Page(""), Page("a" * 40), Page("b" * 40)]

        def __init__(self, *_):
            pass

    import pypdf

    path = tmp_path / "a.pdf"
    path.write_bytes(b"%PDF-1.4")
    monkeypatch.setattr(pypdf, "PdfReader", Reader)
    monkeypatch.setattr(docint, "MAX_TEXT_CHARS", 50)
    result = docint.extract(path)
    assert result["pages_done"] == 4 and len(result["text"].replace("\n", "")) == 50


# --- Metin ------------------------------------------------------------------------

def test_labels_cover_every_enum():
    assert set(INVESTIGATION_LABELS) == set(INVESTIGATION_STATUSES)
    assert set(INBOX_ITEM_TYPES) <= set(INBOX_TYPE_LABELS)


def test_vault_notes_are_turkish_and_links_survive_odd_names(client, conn, make_entity, make_investigation):
    assert vault.wikilink("entities", "12345678-x", "A|B [C]") .endswith("|A B C]]")
    make_entity()
    make_investigation()
    client.post("/vault/render")
    notes = "\n".join(p.read_text("utf-8").split("---", 2)[-1] for p in Path(vault.VAULT_DIR).rglob("*.md"))
    assert not re.search(r"^## .*(Known|Claim'|Entity'|Event'|Investigation'|Findings)|\(OPEN\)|Research Question", notes, re.M)


def test_transition_error_speaks_turkish(client, make_investigation):
    inv = make_investigation()
    r = client.post(f"/investigations/{inv['id']}/transition", json={"to_status": "CLOSED"})
    assert r.status_code == 409 or r.status_code == 422
    assert "“Açık”" in r.json()["detail"] and "OPEN" not in r.json()["detail"]


# --- Listeler ----------------------------------------------------------------------

def test_observation_search_pages_and_partitions(client, make_source):
    tag = uuid.uuid4().hex[:8]
    ids = [client.post("/observations", json={"raw_content": f"İzmir {tag} kaydı {i}"}).json()["id"] for i in range(5)]
    client.post("/observations/dismiss", json={"observation_ids": ids[:1]})
    # Tek kaynaklı terfi eşiğin altında kalır ama iddia üretir: artık "bekliyor" değildir.
    client.post(f"/observations/{ids[1]}/promote", json={"source_id": make_source()["id"]})
    find = lambda **p: client.get("/observations/search", params={"q": f"IZMIR {tag}", **p}).json()  # noqa: E731
    assert [o["id"] for o in find(limit=2)["items"]] == ids[:-3:-1], "en yeni üstte, istenen kadar"
    assert find(limit=2)["total"] == 5
    assert [o["id"] for o in find(limit=2, offset=4)["items"]] == ids[:1]
    assert {k: find(status=k)["total"] for k in ("pending", "claimed", "dismissed")} == {
        "pending": 3, "claimed": 1, "dismissed": 1}
    only = client.get("/observations/search", params={"ids": ",".join(ids[:2])}).json()
    assert only["counts"] == {"all": 2, "pending": 0, "claimed": 1, "dismissed": 1}


def test_evidence_list_carries_each_records_own_claims(client, make_source, make_claim):
    source = make_source()["id"]
    first, second, lonely = (_upload(client, f"liste {i} {uuid.uuid4().hex}") for i in range(3))
    a, b = make_claim(source)["id"], make_claim(source)["id"]
    client.put(f"/evidence/{first}/claims/{a}", json={"stance": "SUPPORTS"})
    client.put(f"/evidence/{second}/claims/{b}", json={"stance": "CONTRADICTS"})
    links = {e["id"]: [(c["claim_id"], c["stance"]) for c in e["linked_claims"]] for e in client.get("/evidence").json()}
    assert (links[first], links[second], links[lonely]) == ([(a, "SUPPORTS")], [(b, "CONTRADICTS")], [])


def test_inbox_count_respects_threshold(client, conn):
    before = client.get("/inbox/count").json()["new"]
    now = datetime.now(timezone.utc)
    ids = [uuid.uuid4().hex for _ in range(2)]
    for item, priority in zip(ids, ("LOW", "CRITICAL"), strict=True):
        conn.execute("CREATE (:InboxItem {id: $id, item_type: 'NEW_EVENT', priority: $p, status: 'NEW', title: 'x', created_at: $at})",
                     {"id": item, "p": priority, "at": now})
    saved = client.get("/inbox/settings").json()
    client.put("/inbox/settings", json={"min_priority": "HIGH"})
    try:
        got = client.get("/inbox/count").json()
        assert got["top_priority"] == "CRITICAL" and got["new"] >= 1
        client.put("/inbox/settings", json={"min_priority": "INFO"})
        assert client.get("/inbox/count").json()["new"] == before + 2
    finally:
        client.put("/inbox/settings", json=saved)
        conn.execute("MATCH (n:InboxItem) WHERE n.id IN $ids DELETE n", {"ids": ids})


# --- Ekrana giden metin ------------------------------------------------------------

def test_new_attack_techniques_are_recognized():
    from app import selectorindex

    found = {f.value for f in selectorindex.extract("Saldırgan T1685 ve T1700.001 tekniklerini kullandı; T1900 yok.") if f.kind == "attack"}
    assert found == {"T1685", "T1700.001"}


def test_reasons_use_turkish_decimals():
    from app.labels import tr_num

    assert tr_num(0.4567) == "0,46"
    assert tr_num(2.0, 1) == "2,0"


def test_user_facing_strings_have_no_dash_separator():
    """Dışa aktarım biçimleri (kasa notu, rapor) dışında ekrana giden metinde " — " ayracı yoktur."""
    import ast

    root = Path(archive.__file__).parent
    skip = {"vault.py", "report.py", "models.py"}
    bad = []
    for path in root.rglob("*.py"):
        if path.name in skip:
            continue
        tree = ast.parse(path.read_text(encoding="utf-8"))
        docs = {id(n.value) for n in ast.walk(tree) if isinstance(n, ast.Expr) and isinstance(n.value, ast.Constant)}
        bad += [f"{path.name}:{n.lineno}" for n in ast.walk(tree)
                if isinstance(n, ast.Constant) and isinstance(n.value, str) and id(n) not in docs and " — " in n.value]
    assert bad == []




def test_vulnerability_ids_are_not_entity_candidates(client, make_source):
    source = make_source()
    tail = str(uuid.uuid4().int)[:6]
    for text in (f"Saldırgan CVE-2026-{tail} açığını kullandı.", f"Yama CVE-2026-{tail} için yayımlandı."):
        assert client.post("/claims", json={"text": text, "source_id": source["id"]}).status_code == 201
    names = {c["name"] for c in client.get("/entities/candidates").json()}
    assert f"CVE-2026-{tail}" not in names


def test_turkish_suffixes_do_not_create_new_candidates():
    assert entityextract.normalize_key("Karaburç Limanı'nda") == entityextract.normalize_key("Karaburç Limanı")
    assert entityextract.normalize_key("MV Vela Nord’un") == "mv vela nord"
    assert [p for p, _ in entityextract.extract_phrases("Dün Karaburç Limanı'nın Gri Pusula ile anlaştığı yazıldı")] == [
        "Dün Karaburç Limanı", "Gri Pusula"]
    assert entityextract.normalize_key("O'Neil") == "o'neil"


def test_entity_recall_carries_the_publication_date(client, make_entity, make_source):
    entity, source = make_entity(), make_source()
    client.post("/claims", json={"text": "Eski haber", "source_id": source["id"], "about_entity_id": entity["id"],
                                 "valid_from": "2024-03-01T00:00:00Z"})
    row = client.get(f"/entities/{entity['id']}/recall").json()["related_claims"][0]
    assert row["valid_from"].startswith("2024-03-01")


def test_mention_decision_can_be_undone(client, make_entity, make_source):
    name = f"Ornekliman{uuid.uuid4().hex[:6]}"
    entity, source = make_entity(name=name), make_source()
    claim = client.post("/claims", json={"text": f"{name} açıldı", "source_id": source["id"]}).json()
    pair = {"claim_id": claim["id"], "entity_id": entity["id"], "matched_on": name}

    def pending():
        return any(g["claim_id"] == claim["id"] for g in client.get("/claims/mentions/candidates").json())

    assert pending()
    for action in ("REJECT", "CONFIRM"):
        client.post("/claims/mentions/batch", json={"decisions": [{**pair, "action": action}]})
        assert not pending()
        client.post("/claims/mentions/batch", json={"decisions": [{**pair, "action": "RESET"}]})
        assert pending() and client.get(f"/claims/{claim['id']}/mentions").json() == []


def test_unrelated_pair_decision_can_be_undone(client, make_entity, make_event):
    a, b, event = make_entity(), make_entity(), make_event()
    for e in (a, b):
        client.put(f"/events/{event['id']}/entities/{e['id']}", json={"role": "ilgili"})

    def pending():
        return any({p["a"]["entity_id"], p["b"]["entity_id"]} == {a["id"], b["id"]}
                   for p in client.get("/entities/relations/candidates").json())

    def decide(x, y, action):
        r = client.post("/entities/relations/batch", json={"decisions": [{"from_entity_id": x["id"], "to_entity_id": y["id"], "action": action}]})
        assert r.status_code == 200, r.text

    assert pending()
    decide(a, b, "REJECT")
    assert not pending()
    decide(b, a, "RESET")
    assert pending()


def test_removed_schedule_leaves_the_list_and_paused_one_stays(client, conn, make_source):
    src = make_source()
    keep, gone = (scanning.create_schedule(
        conn, source_id=src["id"], url=f"https://example.com/{src['id']}/{n}", mode="rss",
        interval_minutes=60, item_limit=5, since_days=7, label=None) for n in ("a", "b"))
    client.patch(f"/collectors/schedules/{keep}", json={"active": False})
    assert client.delete(f"/collectors/schedules/{gone}").status_code == 204
    ids = {s["id"] for s in client.get("/collectors/schedules").json()}
    assert keep in ids and gone not in ids
    assert client.patch(f"/collectors/schedules/{gone}", json={"active": True}).status_code == 404
    assert client.delete(f"/collectors/schedules/{gone}").status_code == 404
