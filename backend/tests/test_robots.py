"""robots.txt uyumu — ayrıştırıcı RFC 9309 örnekleriyle, uç davranış sahte ağla."""
import pytest

from app import archive, collector, robots
from app.collector import CollectorFetchError, CollectorRobotsError, CollectorSecurityError, safe_fetch

U = "https://site.example"


@pytest.fixture(autouse=True)
def temiz_onbellek():
    robots.clear_cache()
    yield
    robots.clear_cache()


@pytest.mark.parametrize("metin, yol, izin", [
    ("User-agent: *\nDisallow: /", "/haber", False),
    ("User-agent: *\nDisallow:", "/haber", True),
    ("", "/haber", True),
    # Python'un robotparser'ı burada ilk eşleşmeyi (Allow: /) alıp yanlışlıkla izin veriyor.
    ("User-agent: *\nAllow: /\nDisallow: /api/", "/api/x", False),
    ("User-agent: *\nDisallow: /a\nAllow: /a/b", "/a/b/c", True),
    ("User-agent: *\nDisallow: /x\nAllow: /x", "/x", True),  # eşitlikte izin
    ("User-agent: *\nDisallow: /*.pdf$", "/rapor.pdf", False),
    ("User-agent: *\nDisallow: /*.pdf$", "/rapor.pdf?x=1", True),
    ("User-agent: *\nDisallow: /*?s=", "/ara?s=q", False),
    ("User-agent: *\nDisallow: /%7Eali", "/~ali/x", False),
    # Bize özel grup varsa `*` grubu geçersiz; ad büyük/küçük harf ve sürüm duyarsız.
    ("User-agent: *\nDisallow: /\n\nUser-agent: OsintLab-Collector/0.1\nDisallow: /gizli", "/haber", True),
    ("User-agent: GPTBot\nUser-agent: *\nDisallow: /ozel", "/ozel/x", False),
    ("User-agent: GPTBot\nDisallow: /", "/haber", True),
    ("# yorum\nUser-agent: * # herkes\nDisallow: /k # kapalı\nSitemap: https://x/y", "/k", False),
])
def test_kural_eslesmesi(metin, yol, izin):
    assert (robots.parse(metin).blocking_rule(U + yol) is None) is izin


def test_crawl_delay_tavanli():
    assert robots.parse("User-agent: *\nCrawl-delay: 3").crawl_delay == 3
    assert robots.parse("User-agent: *\nCrawl-delay: 900").crawl_delay == robots.MAX_CRAWL_DELAY
    assert robots.parse("User-agent: *\nCrawl-delay: yavaş").crawl_delay == 0


class _Yanit:
    def __init__(self, status, body, headers=None):
        self.status_code, self._body, self.headers = status, body, headers or {"Content-Type": "text/plain"}

    def iter_content(self, chunk_size):
        yield self._body

    def close(self):
        pass


@pytest.fixture
def sahte_site(monkeypatch):
    sayfalar: dict[str, _Yanit] = {}
    istekler: list[str] = []

    class _Oturum:
        def __enter__(self):
            return self

        def __exit__(self, *exc):
            return False

        def get(self, url, **kw):
            istekler.append(url)
            assert "Mozilla" not in kw["headers"]["User-Agent"], "tarayıcı kimliği taklidi yok"
            return sayfalar[url]

    monkeypatch.setattr(collector, "_session", _Oturum)
    monkeypatch.setattr(collector, "_validate_hop", lambda url, allow: "site.example")
    return sayfalar, istekler


def test_kapali_adrese_istek_atilmaz(sahte_site):
    sayfalar, istekler = sahte_site
    sayfalar[f"{U}/robots.txt"] = _Yanit(200, b"User-agent: *\nDisallow: /ozel/")
    sayfalar[f"{U}/acik"] = _Yanit(200, b"ok")
    with pytest.raises(CollectorRobotsError, match="/ozel/"):
        safe_fetch(f"{U}/ozel/x", {"site.example"})
    assert safe_fetch(f"{U}/acik", {"site.example"})[1] == b"ok"
    # robots.txt bir kez okundu (önbellek), kapalı sayfa hiç istenmedi.
    assert istekler == [f"{U}/robots.txt", f"{U}/acik"]


def test_yonlendirmenin_hedefi_de_denetlenir(sahte_site):
    sayfalar, istekler = sahte_site
    sayfalar[f"{U}/robots.txt"] = _Yanit(200, b"User-agent: *\nDisallow: /ozel/")
    sayfalar[f"{U}/kapi"] = _Yanit(302, b"", {"Location": "/ozel/x"})
    with pytest.raises(CollectorRobotsError):
        safe_fetch(f"{U}/kapi", {"site.example"})
    assert f"{U}/ozel/x" not in istekler


def test_robots_yoksa_serbest_ariza_varsa_beklenir(sahte_site):
    sayfalar, _ = sahte_site
    sayfalar[f"{U}/a"] = _Yanit(200, b"ok")
    sayfalar[f"{U}/robots.txt"] = _Yanit(503, b"")
    with pytest.raises(CollectorFetchError, match="robots.txt"):
        safe_fetch(f"{U}/a", {"site.example"})
    # Arıza önbelleğe girmedi: site toparlanınca okuma sürer.
    sayfalar[f"{U}/robots.txt"] = _Yanit(404, b"")
    assert safe_fetch(f"{U}/a", {"site.example"})[1] == b"ok"


def test_api_uclari_robots_sormaz(sahte_site):
    sayfalar, istekler = sahte_site
    sayfalar[f"{U}/api"] = _Yanit(200, b"{}")
    safe_fetch(f"{U}/api", {"site.example"}, robots=False)
    assert istekler == [f"{U}/api"]


def test_arsiv_dogrulamasi_robots_reddini_silinmis_saymaz(conn, monkeypatch, make_source, make_claim):
    """robots kapatması sayfanın yokluğu değil: önceki durum ve skor bağı korunur."""
    claim_id = make_claim(make_source("Robots Kaynağı")["id"], "Robots ile kapanan bir sayfanın başlığı burada")["id"]
    conn.execute(
        "CREATE (:Evidence {id: 'ev-robots', evidence_type: 'arşiv', archive_status: 'DOGRULANDI', "
        "archive_url: 'https://site.example/x', extracted_text: 'Robots ile kapanan bir sayfanın başlığı burada'})")
    conn.execute("MATCH (e:Evidence {id: 'ev-robots'}), (c:Claim {id: $c}) CREATE (e)-[:SUPPORTS]->(c)", {"c": claim_id})

    def kapali(url, allowlist, **kw):
        raise CollectorRobotsError("robots.txt")

    monkeypatch.setattr(archive, "safe_fetch", kapali)
    sonuc = archive.verify_archive(conn, "ev-robots", claim_id)
    assert sonuc["status"] == "DOGRULANDI" and sonuc["scored"] is True


@pytest.mark.parametrize("adres", ["https://a.example:99999/x", "https://[::1/x", "ftp://a.example/x", "https:///x"])
def test_bozuk_adres_500_degil_red(adres):
    with pytest.raises(CollectorSecurityError):
        collector._validate_hop(adres, {"a.example"})


def test_dns_hatasi_ag_hatasidir(monkeypatch):
    def patla(*a, **k):
        raise collector.socket.gaierror("yok")

    monkeypatch.setattr(collector.socket, "getaddrinfo", patla)
    with pytest.raises(CollectorFetchError, match="DNS"):
        collector._validate_hop("https://a.example/x", {"a.example"})
