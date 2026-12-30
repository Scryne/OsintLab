"""Ad çözümleme: cevap vermeyen IPv6 sorgusu isteği bekletmez, bağlantı doğrulanan adrese gider."""
import http.server
import socket
import threading
import time

import pytest

from app import collector, netresolve


def _cevap(ip, port=443):
    return [(None, None, None, "", (ip, port))]


def test_cevapsiz_ipv6_istegi_bekletmez(monkeypatch):
    def sahte(host, port, family=0, *a, **k):
        if family != socket.AF_INET:
            time.sleep(4)
            raise socket.gaierror("AAAA yok")
        return _cevap("93.184.216.34")

    monkeypatch.setattr(netresolve.socket, "getaddrinfo", sahte)
    monkeypatch.setattr(netresolve, "FAMILY_GRACE_SECONDS", 0.1)
    basla = time.monotonic()
    assert netresolve.resolve("a.example", 443) == ["93.184.216.34"]
    assert time.monotonic() - basla < 2


def test_ikinci_cozumleme_onbellekten(monkeypatch):
    cagri = []

    def sahte(host, port, family=0, *a, **k):
        cagri.append(family)
        return _cevap("93.184.216.34")

    monkeypatch.setattr(netresolve.socket, "getaddrinfo", sahte)
    netresolve.resolve("a.example", 443)
    netresolve.resolve("A.example", 443)
    assert len(cagri) == 2  # iki aile, tek tur


def test_iki_aile_de_yoksa_dns_hatasi(monkeypatch):
    def patla(*a, **k):
        raise socket.gaierror("yok")

    monkeypatch.setattr(netresolve.socket, "getaddrinfo", patla)
    with pytest.raises(socket.gaierror):
        netresolve.resolve("a.example", 443)


@pytest.fixture
def yerel_sunucu():
    class Isleyici(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            self.send_response(200)
            self.end_headers()
            self.wfile.write(self.headers["Host"].encode())

        def log_message(self, *a):
            pass

    sunucu = http.server.HTTPServer(("127.0.0.1", 0), Isleyici)
    threading.Thread(target=sunucu.serve_forever, daemon=True).start()
    yield sunucu.server_port
    sunucu.shutdown()
    sunucu.server_close()


def test_baglanti_dogrulanan_adrese_gider_host_basligi_ad_kalir(yerel_sunucu, monkeypatch):
    # Ad gerçekte var olmasa da bağlantı çözülen adrese kurulur: ikinci bir DNS sorgusu yok.
    netresolve._cache[("site.example", yerel_sunucu)] = (time.monotonic() + 60, ["127.0.0.1"])
    monkeypatch.setattr(collector, "is_safe_ip", lambda ip: True)
    with collector._session() as oturum:
        cevap = oturum.get(f"http://site.example:{yerel_sunucu}/", timeout=5)
    assert cevap.text == f"site.example:{yerel_sunucu}"


def test_genel_olmayan_adrese_baglanilmaz(yerel_sunucu):
    netresolve._cache[("site.example", yerel_sunucu)] = (time.monotonic() + 60, ["127.0.0.1"])
    with collector._session() as oturum, pytest.raises(collector.requests.ConnectionError):
        oturum.get(f"http://site.example:{yerel_sunucu}/", timeout=5)
