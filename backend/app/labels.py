"""Sunucunun ürettiği metinlerde (hata, bildirim, gerekçe, rapor, Obsidian notu) geçen değer adları.

Veritabanındaki ve API'deki değerler İngilizce kalır; insanın okuduğu cümlede ham enum durmaz.
Terimler `docs/Terim-Sozlugu.md`, arayüzdeki karşılığı `frontend/src/lib/labels.ts`. Bilinmeyen değer
olduğu gibi döner: yeni eklenen bir enum sessizce kaybolmasın."""

STATE_LABELS = {
    "UNKNOWN": "Bilinmiyor", "OBSERVED": "Gözlemlendi", "REPORTED": "Bildirildi", "SUPPORTED": "Destekleniyor",
    "CORROBORATED": "Doğrulandı", "HIGH_CONFIDENCE": "Yüksek güven", "CONTRADICTED": "Çelişkili",
}
INVESTIGATION_LABELS = {
    "OPEN": "Açık", "ACTIVE": "Sürüyor", "PAUSED": "Duraklatıldı", "RESOLVED": "Sonuçlandı",
    "CLOSED": "Kapatıldı", "ARCHIVED": "Arşivlendi",
}
HYPOTHESIS_LABELS = {
    "PROPOSED": "Önerildi", "SUPPORTED": "Destekleniyor", "WEAKENED": "Zayıfladı",
    "REFUTED": "Çürütüldü", "UNRESOLVED": "Belirsiz",
}
STANCE_LABELS = {
    "SUPPORTS": "destekliyor", "CONTRADICTS": "çürütüyor", "WEAKENS": "zayıflatıyor", "REFUTES": "çürütüyor",
}
SAME_AS_LABELS = {"PENDING": "karar bekliyor", "CONFIRMED": "onaylandı", "REJECTED": "reddedildi"}
NODE_LABELS = {
    "Entity": "Varlık", "Event": "Olay", "Source": "Kaynak", "Investigation": "Soruşturma", "Claim": "İddia",
    "Evidence": "Kanıt", "Selector": "Seçici",
}
ARCHIVE_LABELS = {
    "ARSIVLENDI": "Arşivlendi", "DOGRULANDI": "Doğrulandı", "DEGISMIS": "Değişmiş", "ERISILEMEDI": "Erişilemedi",
}
LINEAGE_METHOD_LABELS = {
    "MANUAL": "elle kuruldu", "TEXT_SIMILARITY": "metin benzerliği", "AGENCY_ATTRIBUTION": "ajans atfı",
    "HYBRID": "metin benzerliği ve ajans atfı",
}
PRIORITY_LABELS = {"CRITICAL": "Kritik", "HIGH": "Yüksek", "MEDIUM": "Orta", "LOW": "Düşük", "INFO": "Bilgi"}
INBOX_TYPE_LABELS = {
    "NEW_EVENT": "Yeni olay", "NEW_RELATIONSHIP": "Yeni ilişki", "SIGNIFICANT_CHANGE": "Önemli değişiklik",
    "INVESTIGATION_UPDATE": "Soruşturma güncellemesi", "CONTRADICTION": "Çelişki",
    "CONFIDENCE_CHANGED": "Güven değişti", "NEW_OBSERVATION": "Yeni gözlem", "SCAN_FAILED": "Tarama başarısız",
    "SELECTOR_ALERT": "Seçici uyarısı", "SELECTOR_CHANGE": "Seçici değişikliği",
}
ENTITY_TYPE_LABELS = {
    "Person": "Kişi", "Organization": "Kurum", "Company": "Şirket", "Location": "Konum",
    "AI Model": "Yapay zekâ modeli", "Product": "Ürün", "Domain": "Alan adı", "Vessel": "Gemi",
    "Aircraft": "Hava aracı", "Malware": "Zararlı yazılım", "Threat Actor": "Tehdit aktörü", "Entity": "Varlık",
}


def label(table: dict[str, str], value: str | None) -> str:
    return table.get(value or "", value or "")


def tr_num(value: float, digits: int = 2) -> str:
    """Ekrana giden ondalık sayı: virgüllü (0,45)."""
    return f"{value:.{digits}f}".replace(".", ",")
