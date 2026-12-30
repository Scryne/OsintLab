"""Kuyrukta aynı haberi tek satıra indirme ve günün kısa listesi.

**Ölçüm (2026-12-30, gerçek kuyruğun kopyası).** 904 bekleyen gözlem, günde ~95 yeni kayıt, 554'ü
eşiğin üstünde. Kuyruğun büyümesinin iki nedeni vardı ve ikisi de "az sinyal" değildi:

1. **Aynı haber birden çok kayıt.** Sayfanın metni iki tarama arasında birkaç karakter değişince
   (değişiklik izleme bunu bilerek ayrı kayıt tutuyor) aynı adres kuyruğa ikinci kez giriyor:
   veri setinde 510 adresin birden çok kaydı var. Elenmiş bir haber de böyle geri dönüyordu.
   Ayrıca aynı olayı iki üç yayın ayrı başlıkla veriyor.
2. **Kimse 554 kaydı okumaz.** Sıralama doğru olsa da ekran "hepsini bitir" diyordu.

Hiçbir kayıt silinmez ya da gizlenmez: gruplama yalnızca bir bağdır (`story_ids`), kısa liste bir
görünümdür; kuyruğun tamamı ve sayıları aynı yerde durur.
"""
import math
import re
from collections import Counter, defaultdict
from datetime import timedelta
from itertools import combinations
from urllib.parse import urlsplit

# Başlık benzerliği (IDF ağırlıklı kapsama). 0.60'ın üstündeki örneklerin hepsi aynı olaydı;
# 0.45-0.60 bandında "iki ayrı bülten", "iki ayrı indirim listesi" başlıyor.
TITLE_THRESHOLD = 0.60
MIN_SHARED_TOKENS = 3
MAX_DAYS_APART = 4
# Bu kadar başlıkta geçen sözcük aday üretmez (hız): "ai", "new" gibi sözcükler herkesi eşlerdi.
MAX_TOKEN_SPREAD = 60
# Ortak sözcüklerden en az biri bu kadar seyrek olmalı. "Adds … Known Exploited Vulnerabilities to
# Catalog" gibi bir şablon tek başına iki duyuruyu aynı haber yapmaz.
RARE_TOKEN_SPREAD = 8

SHORTLIST_DAYS = 3
SHORTLIST_SIZE = 25
SHORTLIST_PER_HOST = 6
SHORTLIST_PER_ENTITY = 6
# Kullanıcının kendi eklediği kayıtlar tarih penceresine bakmadan listeye girer.
_OWN_ENTRY_CODES = {"FROM_DOCUMENT", "MANUAL_ENTRY"}

_TELEGRAM_HEADER = re.compile(r"^\[Telegram @[^\]]+\]")
# Alışveriş ve bülten derlemesi. Kararların ölçümü: bu kalıba uyan 258 kaydın 257'si elenmiş.
_COMMERCIAL = re.compile(
    r"\bpromo codes?\b|\bcoupons?\b|\bdiscount codes?\b|\bcyber monday\b|\bblack friday\b|\bprime day\b"
    r"|\bdeals?\b.*(?:20\d\d|\$\d)|\d% off\b|\$\d+ off\b|\bgifts? (?:for|guides?|ideas)\b|\bbest gifts\b"
    r"|^(?:the )?(?:\d+ )?best .*\(20\d\d\)|\bnewsletter\b.*\bround\b",
    re.I,
)


def headline(text: str | None) -> str:
    for line in (text or "").splitlines():
        line = line.strip()
        if line and not _TELEGRAM_HEADER.match(line):
            return line
    return ""


def is_commercial(text: str | None) -> bool:
    return bool(_COMMERCIAL.search(headline(text)))


def url_key(url: str | None) -> str | None:
    """Aynı sayfanın anahtarı: şema, `www.`, son eğik çizgi ve parça (#…) fark sayılmaz; sorgu sayılır."""
    if not url:
        return None
    try:
        parts = urlsplit(url.strip())
    except ValueError:
        return None
    host = parts.netloc.lower().removeprefix("www.")
    if not host:
        return None
    return f"{host}{parts.path.rstrip('/')}" + (f"?{parts.query}" if parts.query else "")


def group(items: list) -> dict[str, str]:
    """Gözlem id → haber id (gruptaki en eski gözlemin id'si)."""
    from app.corroboration import _tokens  # geç import: corroboration triage üzerinden dolaşıyor

    parent = {i.id: i.id for i in items}

    def find(x: str) -> str:
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    by_url: dict[str, list] = defaultdict(list)
    for item in items:
        by_url[url_key(item.source_url) or item.id].append(item)
    pages: dict[str, dict[str, str]] = {}  # kök → {host: sayfa anahtarı}
    nodes = []
    for key, members in by_url.items():
        root = min(members, key=lambda i: (i.created_at, i.id))
        for member in members:
            parent[member.id] = root.id
        pages[root.id] = {root.host: key} if root.host else {}
        nodes.append((root, _tokens(headline(root.raw_content))))

    spread = Counter(t for _, tokens in nodes for t in tokens)
    idf = {t: math.log(1 + len(nodes) / n) for t, n in spread.items()}
    holders: dict[str, list[int]] = defaultdict(list)
    for index, (_, tokens) in enumerate(nodes):
        for token in tokens:
            if spread[token] <= MAX_TOKEN_SPREAD:
                holders[token].append(index)
    candidates = {pair for indexes in holders.values() for pair in combinations(indexes, 2)}

    scored = []
    for a, b in candidates:
        (item_a, tokens_a), (item_b, tokens_b) = nodes[a], nodes[b]
        # Aynı sitede farklı adres farklı haberdir: "CISA Adds One Known Exploited…" başlığı her
        # hafta başka bir açık için aynen yineleniyor.
        if item_a.host == item_b.host or abs(item_a.created_at - item_b.created_at) > timedelta(days=MAX_DAYS_APART):
            continue
        shared = tokens_a & tokens_b
        if len(shared) < MIN_SHARED_TOKENS or min(spread[t] for t in shared) > RARE_TOKEN_SPREAD:
            continue
        smaller = min(sum(idf[t] for t in tokens_a), sum(idf[t] for t in tokens_b))
        similarity = sum(idf[t] for t in shared) / smaller if smaller else 0.0
        if similarity >= TITLE_THRESHOLD:
            scored.append((similarity, item_a.id, item_b.id))

    for _, a, b in sorted(scored, key=lambda s: (-s[0], s[1], s[2])):
        root_a, root_b = find(a), find(b)
        if root_a == root_b:
            continue
        # Bir haberde bir siteden tek sayfa: yoksa zincirleme benzerlik, ortak bir şablon başlık
        # üzerinden bir ayın bütün duyurularını tek "haber" yapardı.
        if any(pages[root_b].get(host, page) != page for host, page in pages[root_a].items()):
            continue
        parent[root_b] = root_a
        pages[root_a].update(pages[root_b])

    members: dict[str, list] = defaultdict(list)
    for item in items:
        members[find(item.id)].append(item)
    out = {}
    for group_items in members.values():
        story_id = min(group_items, key=lambda i: (i.created_at, i.id)).id
        out.update({i.id: story_id for i in group_items})
    return out


def representatives(items: list) -> list:
    """Haber başına tek satır: en yüksek puanlı, eşitlikte en yeni sürüm. Giriş sırası korunur."""
    best: dict[str, object] = {}
    for item in items:
        current = best.get(item.story_id)
        if current is None or (item.signal_score, item.created_at) > (current.signal_score, current.created_at):
            best[item.story_id] = item
    chosen = {i.id for i in best.values()}
    return [i for i in items if i.id in chosen]


def shortlist(items: list, *, threshold: float) -> list:
    """Bugün bakılacak haberler: en çok `SHORTLIST_SIZE`, puana göre.

    Girer: eşiğin üstündeki son üç günün haberleri ve (yaşı, puanı ne olursa olsun) senin eklediğin
    belge ve notlar. Girmez: sayfasının önceki sürümünü elediğin haber. Pencere en yeni kayıttan
    ölçülür; toplama bir süre durduysa liste boşalmaz. Tek bir site ya da tek bir varlık listeyi
    dolduramaz: açık bir OpenAI soruşturması varken 25 satırın 21'i OpenAI oluyordu."""
    if not items:
        return []
    since = max(i.created_at for i in items) - timedelta(days=SHORTLIST_DAYS)
    picked, per_host, per_entity = [], Counter(), Counter()
    ordered = sorted(representatives(items), key=lambda i: (-i.signal_score, -i.created_at.timestamp()))
    for item in ordered:
        if item.prior_decision == "DISMISSED" or not (
            any(r.code in _OWN_ENTRY_CODES for r in item.signal_reasons)
            or (item.signal_score >= threshold and item.created_at >= since)
        ):
            continue
        host = item.host or ""
        entity = item.matched_entities[0]["id"] if item.matched_entities else ""
        if (host and per_host[host] >= SHORTLIST_PER_HOST) or (entity and per_entity[entity] >= SHORTLIST_PER_ENTITY):
            continue
        per_host[host] += 1
        per_entity[entity] += 1
        picked.append(item)
        if len(picked) == SHORTLIST_SIZE:
            break
    return picked
