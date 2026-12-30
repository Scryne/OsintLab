"""robots.txt uyumu — site okuyan her istek için (tarama, arşiv doğrulama, yeniden ayrıştırma,
aktif HTTP modülü).

2026-12-30 denetimine kadar toplayıcı kendini dürüstçe tanıtıyor (`OsintLab-Collector`) ama
site sahibinin kuralını hiç sormuyordu. Kişisel ölçekte bile kural sahibinindir; ayrıca engellenen
bir istemci olmak, izinli bir istemci olmaktan çok daha çabuk kaynak kaybettirir.

Neden `urllib.robotparser` değil: standart kütüphane ilk eşleşen kuralı alıyor. RFC 9309 en UZUN
eşleşmeyi (eşitlikte izni) söylüyor; `Allow: /` + `Disallow: /api/` yazan bir sitede ilki `/api/`yi
açık sanıyor. `*` ve `$` desenlerini de tanımıyor.

RFC 9309'un durum ayrımı: 4xx = kural yok, serbest. 5xx/429/ulaşılamıyor = bilinmiyor, bu tur okunmaz
(geçici hata sayılır, kaynağın hata sayacına düşer).

Belgelenmiş API uçları (crt.sh, NVD, Wikidata…) bu kontrolden geçmez: onları kullanım koşulları ve
`enrichment.base.HOST_INTERVALS` yönetiyor; robots tarayıcılar içindir."""
from __future__ import annotations

import re
import threading
import time
from dataclasses import dataclass, field
from functools import lru_cache
from urllib.parse import quote, unquote, urlsplit

PRODUCT_TOKEN = "osintlab-collector"
MAX_ROBOTS_BYTES = 1_000_000
CACHE_SECONDS = 24 * 3600
# `Crawl-delay` standartta yok ama yazan site bir şey söylüyor. Tavan: tek bir site bütün taramayı
# dakikalarca bekletemesin.
MAX_CRAWL_DELAY = 10.0


@dataclass(frozen=True)
class Rule:
    allow: bool
    path: str


@dataclass
class Rules:
    rules: list[Rule] = field(default_factory=list)
    crawl_delay: float = 0.0

    def blocking_rule(self, url: str) -> str | None:
        """Adresi kapatan kuralın metni; izinliyse None."""
        target = _target(url)
        best: Rule | None = None
        for rule in self.rules:
            if not _pattern(rule.path).match(target):
                continue
            if best is None or len(rule.path) > len(best.path) or (len(rule.path) == len(best.path) and rule.allow):
                best = rule
        return None if best is None or best.allow else f"Disallow: {best.path}"


ALLOW_ALL = Rules()


def _canonical(path: str) -> str:
    """Yüzde kodlaması iki tarafta da aynı biçimde (`/%7Eb` == `/~b`)."""
    return quote(unquote(path), safe="/*$?=&;:@!'(),+~-._[]%")


def _target(url: str) -> str:
    parts = urlsplit(url)
    path = parts.path or "/"
    return _canonical(f"{path}?{parts.query}" if parts.query else path)


@lru_cache(maxsize=4096)
def _pattern(path: str) -> re.Pattern:
    anchored = path.endswith("$")
    body = path[:-1] if anchored else path
    return re.compile(".*".join(re.escape(p) for p in body.split("*")) + ("$" if anchored else ""), re.DOTALL)


def parse(text: str) -> Rules:
    """Bize ait grup varsa yalnız o, yoksa `*` grubu. Aynı adı taşıyan gruplar birleşir."""
    groups: list[tuple[set[str], list[Rule], list[float]]] = []
    expecting_agents = False
    for raw in text.lstrip("\ufeff").splitlines():
        key, sep, value = raw.split("#", 1)[0].partition(":")
        if not sep:
            continue
        key, value = key.strip().lower(), value.strip()
        if key == "user-agent":
            if not expecting_agents:
                groups.append((set(), [], []))
                expecting_agents = True
            groups[-1][0].add(value.lower().split("/")[0].strip())
        elif key in ("allow", "disallow") and groups:
            expecting_agents = False
            if value:  # boş `Disallow:` = kısıt yok
                groups[-1][1].append(Rule(key == "allow", _canonical(value)))
        elif key == "crawl-delay" and groups:
            expecting_agents = False
            try:
                groups[-1][2].append(float(value))
            except ValueError:
                pass
    for wanted in (PRODUCT_TOKEN, "*"):
        chosen = [g for g in groups if wanted in g[0]]
        if chosen:
            delay = max((d for g in chosen for d in g[2]), default=0.0)
            return Rules([r for g in chosen for r in g[1]], min(max(delay, 0.0), MAX_CRAWL_DELAY))
    return ALLOW_ALL


_cache: dict[str, tuple[float, Rules]] = {}
_last_read: dict[str, float] = {}
_lock = threading.Lock()


def clear_cache() -> None:
    with _lock:
        _cache.clear()
        _last_read.clear()


def rules_for(url: str, fetch) -> Rules:
    """`fetch(robots_url) -> bytes | None`: None = robots.txt yok (4xx). Ulaşılamıyorsa kendi
    istisnasını yükseltir ve sonuç önbelleğe GİRMEZ."""
    parts = urlsplit(url)
    origin = f"{parts.scheme}://{parts.netloc}".lower()
    with _lock:
        cached = _cache.get(origin)
    if cached and time.monotonic() - cached[0] < CACHE_SECONDS:
        return cached[1]
    body = fetch(f"{origin}/robots.txt")
    rules = ALLOW_ALL if body is None else parse(body.decode("utf-8", errors="replace"))
    with _lock:
        _cache[origin] = (time.monotonic(), rules)
    return rules


def wait_turn(url: str, rules: Rules) -> None:
    """`Crawl-delay` yazan sitede art arda iki okuma arasını açar (toplu arşiv doğrulaması)."""
    if not rules.crawl_delay:
        return
    host = urlsplit(url).netloc.lower()
    with _lock:
        now = time.monotonic()
        start = max(now, _last_read.get(host, 0.0) + rules.crawl_delay) if host in _last_read else now
        _last_read[host] = start
    if start > now:
        time.sleep(start - now)
