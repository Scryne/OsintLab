"""Kuyrukta haber gruplama, kısa liste ve kararların doğru sayılması (2026-12-30 denetimi)."""
import uuid
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

from app import aging, stories, triage
from app.models import ObservationDismiss

NOW = datetime(2026, 12, 30, tzinfo=timezone.utc)


def _item(title, host="a.com", *, days=0, url=None, score=0.5, codes=(), entity=None, prior=None):
    oid = uuid.uuid4().hex
    return SimpleNamespace(
        id=oid, raw_content=title, host=host, source_url=url or f"https://{host}/{oid}",
        created_at=NOW - timedelta(days=days), signal_score=score, signal_total=score, story_id=oid, prior_decision=prior,
        signal_reasons=[SimpleNamespace(code=c) for c in codes],
        matched_entities=[{"id": entity}] if entity else [],
    )


def _filler():
    return [_item(f"alakasız{n} başlık{n} metni{n} burada{n}", f"dolgu{n}.com") for n in range(20)]


def test_versions_of_one_page_are_one_story():
    a = _item("Haber", url="https://www.a.com/x/", days=1)
    b = _item("Haber düzeltildi", url="http://a.com/x#ust")
    c = _item("Haber", url="https://a.com/x?sayfa=2")
    ids = stories.group([a, b, c])
    assert ids[a.id] == ids[b.id] == a.id and ids[c.id] == c.id


def test_same_event_from_two_outlets_but_not_a_weekly_template():
    eu, eu2 = _item("EU fines TikTok record billion over addictive design", "a.com"), _item(
        "TikTok hit with record billion EU fine for addictive design", "b.com")
    late = _item("EU fines TikTok record billion over addictive design", "c.com", days=9)
    weekly = [_item("CISA adds one known exploited vulnerability to catalog", "cisa.gov", days=d) for d in range(3)]
    ids = stories.group([eu, eu2, late, *weekly, *_filler()])
    assert ids[eu.id] == ids[eu2.id] != ids[late.id]
    assert len({ids[w.id] for w in weekly}) == 3


def test_shortlist_is_fresh_diverse_and_respects_decisions():
    many = [_item(f"h{n}", "tek.com", score=0.9) for n in range(20)]
    same_entity = [_item(f"e{n}", f"s{n}.com", score=0.8, entity="x") for n in range(20)]
    old, low = _item("eski", "o.com", days=10, score=1.0), _item("düşük", "l.com", score=0.1)
    own = _item("belge", "", days=40, score=0.2, codes=("FROM_DOCUMENT",))
    seen = _item("elenmişti", "p.com", score=1.0, prior="DISMISSED")
    picked = {i.id for i in stories.shortlist([*many, *same_entity, old, low, own, seen], threshold=0.4)}
    assert len(picked & {i.id for i in many}) == stories.SHORTLIST_PER_HOST
    assert len(picked & {i.id for i in same_entity}) == stories.SHORTLIST_PER_ENTITY
    assert own.id in picked and not picked & {old.id, low.id, seen.id}
    assert stories.shortlist([], threshold=0.4) == []


def test_commercial_titles():
    for title in ("Hulu Promo Codes & Discounts: 20% Off in November 2026", "The easiest Apple Watch is $50 off",
                  "Best Electric Bikes (2026): Commuting", "SECURITY AFFAIRS MALWARE NEWSLETTER ROUND 126"):
        assert stories.is_commercial(title), title
    for title in ("OpenAI signs deal with Microsoft", "The best argument against a chip ban", "CISA adds two flaws"):
        assert not stories.is_commercial(title), title


def _observe(client, text, url):
    return client.post("/observations", json={"raw_content": text, "source_url": url}).json()["id"]


def test_aging_is_not_counted_as_a_user_decision(client, conn):
    host = f"t{uuid.uuid4().hex[:8]}.com"
    ids = [_observe(client, f"metin {n} {uuid.uuid4().hex}", f"https://{host}/{n}") for n in range(12)]
    reason = aging.reason_for(7, False)
    triage.dismiss(conn, ObservationDismiss(observation_ids=ids, reason=reason))
    ctx = triage._load_context(conn)
    assert host not in ctx["host_dismiss_rate"] and f"{host}/0" not in ctx["prior_decisions"]
    triage.undismiss(conn, ids)
    triage.dismiss(conn, ObservationDismiss(observation_ids=ids, reason="ilgisiz"))
    ctx = triage._load_context(conn)
    assert ctx["host_dismiss_rate"][host] == 1.0 and ctx["prior_decisions"][f"{host}/0"] == "DISMISSED"


def test_queue_views_never_hide_records(client, make_entity):
    name = f"Zeta{uuid.uuid4().hex[:6]}"
    make_entity(name=name)
    url = f"https://t{uuid.uuid4().hex[:8]}.com/haber"
    first, second = _observe(client, f"{name} limanı kapattı", url), _observe(client, f"{name} limanı kapattı.", url)
    get = lambda view: client.get("/observations/queue", params={"limit": 5000, "view": view}).json()
    full, grouped = get("all"), get("stories")
    row = next(i for i in full["items"] if i["id"] == first)
    assert set(row["story_ids"]) == {first, second}
    assert len(full["items"]) == full["stats"]["pending"]
    assert len({first, second} & {i["id"] for i in grouped["items"]}) == 1
    assert grouped["matched"] == full["stats"]["stories"]
    assert len(get("shortlist")["items"]) == full["stats"]["shortlist"] <= stories.SHORTLIST_SIZE
    assert {"HEADLINE_ENTITY", "KNOWN_ENTITY"} <= {r["code"] for r in row["signal_reasons"]}
