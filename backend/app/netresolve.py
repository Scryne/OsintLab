"""Ad çözümleme ve adrese sabitlenmiş bağlantı.

İki sorunu birlikte çözer (2026-12-30 denetimi):

1. **Süre.** IPv6 kaydı olmayan bir alan adında `getaddrinfo` (AF_UNSPEC), AAAA sorgusuna cevap
   vermeyen bir yönlendiricinin arkasında her çağrıda ~12 sn bekliyor. Bir sayfa okuması adı dört
   kez çözüyordu (doğrulama + bağlantı, robots.txt + sayfa) ve 45 sn'lik toplam süre sınırı daha
   ilk bayt gelmeden doluyordu: krebsonsecurity, openai ve arstechnica taramaları "sunucu yavaş"
   diye başarısız yazılıyordu, oysa üçü de 0,3 sn'de cevap veriyor.
2. **DNS rebinding.** Doğrulanan adresle bağlanılan adres iki ayrı sorgudan geliyordu. Bağlantı
   artık doğrulanmış adreslerin kendisine kuruluyor, ad ikinci kez sorulmuyor.
"""
import socket
import threading
import time

from requests.adapters import HTTPAdapter
from urllib3.connection import HTTPConnection, HTTPSConnection
from urllib3.connectionpool import HTTPConnectionPool, HTTPSConnectionPool
from urllib3.exceptions import NewConnectionError

# IPv4 cevabı geldikten sonra IPv6'ya tanınan ek süre: ikisi de varsa ikisi de kullanılır,
# cevap vermeyen taraf isteği bekletmez.
FAMILY_GRACE_SECONDS = 1.0
RESOLVE_TIMEOUT_SECONDS = 15.0
CACHE_SECONDS = 300.0
_CACHE_LIMIT = 512

_cache: dict[tuple[str, int], tuple[float, list[str]]] = {}
_cache_lock = threading.Lock()


def clear_cache() -> None:
    with _cache_lock:
        _cache.clear()


def resolve(host: str, port: int) -> list[str]:
    """Adın adresleri (IPv4 önce). Bulunamazsa `socket.gaierror`, ad bozuksa `UnicodeError`."""
    key = (host.lower(), port)
    now = time.monotonic()
    with _cache_lock:
        hit = _cache.get(key)
        if hit and hit[0] > now:
            return list(hit[1])
    addresses = _resolve_families(host, port)
    with _cache_lock:
        if len(_cache) >= _CACHE_LIMIT:
            _cache.clear()
        _cache[key] = (now + CACHE_SECONDS, addresses)
    return list(addresses)


def _resolve_families(host: str, port: int) -> list[str]:
    results: dict[int, list[str] | Exception] = {}
    changed = threading.Condition()

    def ask(family: int) -> None:
        try:
            infos = socket.getaddrinfo(host, port, family, socket.SOCK_STREAM)
            answer: list[str] | Exception = list(dict.fromkeys(info[4][0] for info in infos))
        except (OSError, UnicodeError) as exc:
            answer = exc
        with changed:
            results[family] = answer
            changed.notify_all()

    families = (socket.AF_INET, socket.AF_INET6)
    for family in families:
        threading.Thread(target=ask, args=(family,), name=f"dns-{host[:40]}", daemon=True).start()

    with changed:
        changed.wait_for(
            lambda: len(results) == len(families) or any(isinstance(r, list) and r for r in results.values()),
            RESOLVE_TIMEOUT_SECONDS,
        )
        changed.wait_for(lambda: len(results) == len(families), FAMILY_GRACE_SECONDS)
        answers = [results.get(family) for family in families]

    addresses = list(dict.fromkeys(ip for answer in answers if isinstance(answer, list) for ip in answer))
    if addresses:
        return addresses
    for answer in answers:
        if isinstance(answer, Exception):
            raise answer
    raise socket.gaierror(f"{host} adı {RESOLVE_TIMEOUT_SECONDS:.0f} saniyede çözümlenemedi")


class _PinnedMixin:
    """Bağlantıyı `check`ten geçen adreslerden birine kurar; TLS adı ve sertifika denetimi
    sunucu adıyla yapılmaya devam eder (yalnızca soketin gittiği adres sabit)."""

    check = staticmethod(lambda _ip: True)

    def _new_conn(self) -> socket.socket:
        name = self._dns_host
        try:
            addresses = [ip for ip in resolve(name, self.port) if type(self).check(ip)]
        except (OSError, UnicodeError) as exc:
            raise NewConnectionError(self, f"{name} çözümlenemedi: {exc}") from exc
        failure: Exception | None = None
        for address in addresses:
            self._dns_host = address
            try:
                return super()._new_conn()
            except Exception as exc:  # noqa: BLE001 — sıradaki adres denenir, sonuncusu yükselir
                failure = exc
            finally:
                self._dns_host = name
        raise failure or NewConnectionError(self, f"{name} için genel bir adres yok")


def pinned_adapter(check) -> HTTPAdapter:
    """`check(ip)`ten geçmeyen adrese hiç bağlanmayan bir requests adaptörü."""

    class Plain(_PinnedMixin, HTTPConnection):
        pass

    class Tls(_PinnedMixin, HTTPSConnection):
        pass

    Plain.check = Tls.check = staticmethod(check)

    class PlainPool(HTTPConnectionPool):
        ConnectionCls = Plain

    class TlsPool(HTTPSConnectionPool):
        ConnectionCls = Tls

    adapter = HTTPAdapter()
    adapter.poolmanager.pool_classes_by_scheme = {"http": PlainPool, "https": TlsPool}
    return adapter
