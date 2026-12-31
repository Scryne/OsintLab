"""v6 — NATO/Admiralty (STANAG 2511) derecelendirmesi: kaynak güvenilirliği (A-F) + bilgi
doğruluğu (1-6), ör. "B2".

İstihbarat raporlarının ortak dili bu iki karakterli kod. OsintLab'in kendi ölçüleri zaten var
(Source.reliability, Claim.knowledge_state); bu modül YENİ bir değerlendirme yapmaz, mevcut
deterministik değerleri standart koda ÇEVİRİR. Eşlemenin gerekçesi:

Kaynak (A-F) — `Source.reliability` (kullanıcının verdiği 0-1 değer):
    A ≥ 0.90 tamamen güvenilir · B ≥ 0.75 genellikle güvenilir · C ≥ 0.60 oldukça güvenilir ·
    D ≥ 0.40 genellikle güvenilmez · E < 0.40 güvenilmez · F değerlendirilemez (değer yok).

Bilgi (1-6) — STANAG'ın ölçüsü bağımsız teyittir, confidence formülünün doğrulama bileşeniyle
aynı eksen:
    1 başka bağımsız kaynaklarca teyitli  ← CORROBORATED, HIGH_CONFIDENCE ve en az bir bağımsız teyit
    2 muhtemelen doğru                    ← SUPPORTED; ya da ölçünün yalnız yarısı var: bağımsız teyit
                                            var ama puan eşiğin altında, ya da puan yüksek ama teyit yok
    3 olası (tek kaynak, bağımsız teyit yok) ← REPORTED
    5 ihtimal dışı (çelişiyor)            ← CONTRADICTED
    6 doğruluğu değerlendirilemez          ← OBSERVED, UNKNOWN
4 ("şüpheli") kullanılmıyor: sistemin bir iddiayı çelişki OLMADAN şüpheli sayacak deterministik
bir ölçüsü yok; uydurmak yerine boş bırakılıyor.
"""
from __future__ import annotations

RELIABILITY = {
    "A": "Tamamen güvenilir", "B": "Genellikle güvenilir", "C": "Oldukça güvenilir",
    "D": "Genellikle güvenilmez", "E": "Güvenilmez", "F": "Değerlendirilemez",
}
CREDIBILITY = {
    1: "Teyitli", 2: "Muhtemelen doğru", 3: "Olası", 4: "Şüpheli", 5: "İhtimal dışı", 6: "Değerlendirilemez",
}
_STATE_TO_CREDIBILITY = {
    "HIGH_CONFIDENCE": 1, "CORROBORATED": 1, "SUPPORTED": 2, "REPORTED": 3,
    "CONTRADICTED": 5, "OBSERVED": 6, "UNKNOWN": 6,
}


def source_grade(reliability: float | None) -> str:
    if reliability is None:
        return "F"
    for grade, floor in (("A", 0.90), ("B", 0.75), ("C", 0.60), ("D", 0.40)):
        if reliability >= floor:
            return grade
    return "E"


def info_grade(knowledge_state: str | None, *, independent: bool) -> int:
    """Durum tek başına yetmez: puan kaynak ve kanıtla da yükselir. `independent`, iddiayı en az bir
    bağımsız kökün doğruladığını söyler; "teyitli" yalnız onunla verilir."""
    grade = _STATE_TO_CREDIBILITY.get(knowledge_state or "UNKNOWN", 6)
    if grade == 1 and not independent:
        return 2
    if grade == 3 and independent:
        return 2
    return grade


def _basis(grade: int, independent: bool) -> str:
    if grade == 5:
        return "Başka bir iddiayla çelişiyor"
    if grade == 6:
        return "Değerlendirmeye yetecek bilgi yok"
    if grade == 1:
        return "Bağımsız kaynak doğruluyor"
    if independent:
        return "Bağımsız kaynak doğruluyor, puan teyit eşiğinin altında"
    return "Kanıtlı, bağımsız doğrulaması yok" if grade == 2 else "Tek kaynak, bağımsız doğrulaması yok"


def code(reliability: float | None, knowledge_state: str | None, *, independent: bool) -> dict:
    s, i = source_grade(reliability), info_grade(knowledge_state, independent=independent)
    return {"code": f"{s}{i}", "source": s, "source_label": RELIABILITY[s], "info": i,
            "info_label": CREDIBILITY[i], "basis": _basis(i, independent)}
