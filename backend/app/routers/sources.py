import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException

from app.db import fetch_all, fetch_one, get_connection, locked
from app.labels import LINEAGE_METHOD_LABELS, label
from app.lineage import detect_derivation, resolve_independent_root
from app.models import LineageDetectRequest, LineageLinkRequest, Source, SourceCreate
from app.routers.claims import _recompute_and_store
from app.vault import safe_render_vault

router = APIRouter(prefix="/sources", tags=["sources"])

_FIELDS = (
    "s.id AS id, s.name AS name, s.source_type AS source_type, s.url AS url, "
    "s.reliability AS reliability, s.created_at AS created_at"
)


@router.post("", response_model=Source, status_code=201)
def create_source(payload: SourceCreate) -> Source:
    conn = get_connection()
    source_id = str(uuid.uuid4())
    created_at = datetime.now(timezone.utc)
    conn.execute(
        "CREATE (:Source {id: $id, name: $name, source_type: $source_type, url: $url, "
        "reliability: $reliability, created_at: $created_at})",
        {
            "id": source_id,
            "name": payload.name,
            "source_type": payload.source_type,
            "url": payload.url,
            "reliability": payload.reliability,
            "created_at": created_at,
        },
    )
    safe_render_vault(conn)
    return Source(id=source_id, created_at=created_at, **payload.model_dump())


@router.get("", response_model=list[Source])
def list_sources() -> list[Source]:
    conn = get_connection()
    result = conn.execute(f"MATCH (s:Source) RETURN {_FIELDS} ORDER BY s.created_at")
    return [Source(**row) for row in fetch_all(result)]


@router.get("/{source_id}", response_model=Source)
def get_source(source_id: str) -> Source:
    conn = get_connection()
    result = conn.execute(f"MATCH (s:Source {{id: $id}}) RETURN {_FIELDS}", {"id": source_id})
    row = fetch_one(result)
    if row is None:
        raise HTTPException(status_code=404, detail="Kaynak bulunamadı")
    return Source(**row)


@router.delete("/{source_id}", status_code=204)
@locked
def delete_source(source_id: str) -> None:
    """DETACH DELETE ilişkileri de sessizce siler — bir Source'un ASSERTS ettiği Claim'ler
    varsa bu, Claim.source_id'nin (aslında ASSERTS kenarından read-time türetiliyor, bkz.
    _claim_source_id) boş string'e düşmesi demek: provenance sessizce kayboluyordu. Aynı
    şekilde DERIVED_FROM lineage zincirinin (Faz 6) ortasındaki bir Source silinirse zincir
    kopardı. History Is Immutable ilkesiyle tutarlı olarak, bu iki ilişkiden biri varsa
    silme reddedilir — kullanıcı önce claim'leri başka bir source'a taşımalı ya da bilerek
    kabul etmeli (v1'de "force" seçeneği yok, YAGNI)."""
    conn = get_connection()
    if fetch_one(conn.execute("MATCH (s:Source {id: $id}) RETURN s.id AS id", {"id": source_id})) is None:
        raise HTTPException(status_code=404, detail="Kaynak bulunamadı")
    asserted_claims = fetch_all(
        conn.execute(
            "MATCH (s:Source {id: $id})-[:ASSERTS]->(c:Claim) RETURN c.id AS id", {"id": source_id}
        )
    )
    if asserted_claims:
        raise HTTPException(
            status_code=409,
            detail=f"Kaynak silinemedi: {len(asserted_claims)} iddia bu kaynağa dayanıyor (menşe kaybı riski)",
        )
    lineage_links = fetch_all(
        conn.execute(
            "MATCH (s:Source {id: $id})-[:DERIVED_FROM]-(:Source) RETURN s.id AS id", {"id": source_id}
        )
    )
    if lineage_links:
        raise HTTPException(
            status_code=409,
            detail="Kaynak silinemedi: bir köken (türetme) zincirinde yer alıyor",
        )
    conn.execute("MATCH (s:Source {id: $id}) DETACH DELETE s", {"id": source_id})
    safe_render_vault(conn)


def _claim_text_source_created(conn, claim_id: str) -> dict:
    row = fetch_one(
        conn.execute(
            "MATCH (s:Source)-[:ASSERTS]->(c:Claim {id: $id}) "
            "RETURN c.text AS text, coalesce(c.valid_from, c.created_at) AS published_at, s.id AS source_id",
            {"id": claim_id},
        )
    )
    if row is None:
        raise HTTPException(status_code=404, detail=f"İddia bulunamadı ya da dayandığı bir kaynak yok: {claim_id}")
    return row


def _claims_touched_by_lineage(conn, downstream_id: str, upstream_id: str) -> set[str]:
    """Köken bağı değişince güveni yeniden hesaplanacak iddialar.

    Yalnız iki ucun iddiaları değil: bağımsız kök zincirin TAMAMINDA değişir (C → B → A'da B–A bağı
    kurulunca C'nin kökü de değişir) ve kökü değişen bir kaynak, doğruladığı komşu iddiaların da
    bağımsızlık puanını değiştirir. Kaldırma ucu komşuları, iki uç da zinciri atlıyordu; skorlar
    başka bir yazma onları tazeleyene kadar bayat kalıyordu (2026-12-30 denetimi)."""
    rows = fetch_all(conn.execute(
        "MATCH (d:Source)-[:DERIVED_FROM*1..10]->(s:Source) WHERE s.id IN [$down, $up] RETURN DISTINCT d.id AS id",
        {"down": downstream_id, "up": upstream_id},
    ))
    source_ids = sorted({downstream_id, upstream_id} | {r["id"] for r in rows})
    affected = fetch_all(conn.execute(
        "MATCH (s:Source)-[:ASSERTS]->(c:Claim) WHERE s.id IN $ids "
        "OPTIONAL MATCH (c)-[:CORROBORATES]->(other:Claim) RETURN DISTINCT c.id AS id, other.id AS other_id",
        {"ids": source_ids},
    ))
    return {r["id"] for r in affected} | {r["other_id"] for r in affected if r["other_id"]}


@router.post("/lineage/detect")
@locked
def detect_lineage(payload: LineageDetectRequest) -> dict:
    """Q6: iki claim'in metnini (near-duplicate shingle containment) ve ajans-atıf sinyalini
    karşılaştırır. Türetilmiş bulunursa, daha SONRA yayımlanan claim'in kaynağından daha
    ÖNCE yayımlanana doğru bir DERIVED_FROM ilişkisi kurulur (Site B -> Site A -> Agency
    zinciri) — bkz. app/lineage.py karar gerekçesi."""
    conn = get_connection()
    claim_a = _claim_text_source_created(conn, payload.claim_id_a)
    claim_b = _claim_text_source_created(conn, payload.claim_id_b)

    detection = detect_derivation(claim_a["text"], claim_b["text"])

    result = {
        "similarity": detection.similarity,
        "shared_agencies": detection.shared_agencies,
        "is_derived": detection.is_derived,
        "method": detection.method,
        "edge_created": False,
    }

    if not detection.is_derived:
        return result

    if claim_a["source_id"] == claim_b["source_id"]:
        result["note"] = "Aynı kaynak — köken ilişkisi gereksiz."
        return result

    # Daha sonra YAYIMLANAN (downstream) -> daha önce yayımlanan (upstream). Kayıt anı değil: aynı
    # taramada gelen iki haberden hangisinin önce işlendiği rastlantıdır, kimin kimden aldığı değil.
    if claim_a["published_at"] <= claim_b["published_at"]:
        upstream_id, downstream_id = claim_a["source_id"], claim_b["source_id"]
    else:
        upstream_id, downstream_id = claim_b["source_id"], claim_a["source_id"]

    existing = fetch_one(
        conn.execute(
            "MATCH (:Source {id: $down})-[r:DERIVED_FROM]->(:Source {id: $up}) RETURN r.method AS method",
            {"down": downstream_id, "up": upstream_id},
        )
    )
    if existing is not None:
        result["note"] = "Bu köken bağı zaten kurulu."
        result["edge_created"] = False
        result["downstream_source_id"] = downstream_id
        result["upstream_source_id"] = upstream_id
        return result

    # Elle bağlama ucundaki döngü koruması burada da: yön claim'lerin oluşturulma sırasından
    # seçildiği için ters sırada gelen ikinci bir çift A→B'nin üstüne B→A kurabiliyordu.
    if fetch_one(
        conn.execute(
            "MATCH (:Source {id: $up})-[:DERIVED_FROM*1..10]->(:Source {id: $down}) RETURN 1 AS hit",
            {"up": upstream_id, "down": downstream_id},
        )
    ) is not None:
        result["note"] = (
            "Ters yönde bir köken bağı zaten var (üst kaynak bu kaynaktan türetilmiş) — döngü "
            "kurulmadı. Yön yanlışsa var olan bağı kaldırıp elle kur."
        )
        result["downstream_source_id"] = downstream_id
        result["upstream_source_id"] = upstream_id
        return result

    now = datetime.now(timezone.utc)
    conn.execute(
        "MATCH (down:Source {id: $down}), (up:Source {id: $up}) "
        "CREATE (down)-[:DERIVED_FROM {method: $method, similarity: $similarity, "
        "shared_agencies: $agencies, detected_at: $now}]->(up)",
        {
            "down": downstream_id,
            "up": upstream_id,
            "method": detection.method,
            "similarity": detection.similarity,
            "agencies": ",".join(detection.shared_agencies),
            "now": now,
        },
    )

    affected_ids = _claims_touched_by_lineage(conn, downstream_id, upstream_id)
    for cid in affected_ids:
        _recompute_and_store(conn, cid)

    result["edge_created"] = True
    result["downstream_source_id"] = downstream_id
    result["upstream_source_id"] = upstream_id
    result["recomputed_claim_ids"] = sorted(affected_ids)
    safe_render_vault(conn)
    return result


@router.get("/{source_id}/claims")
def list_source_claims(source_id: str) -> list[dict]:
    """Bu kaynağın attığı (ASSERTS) claim'ler — Faz 13, kaynak detay sayfası için.

    Bugüne kadar bu sorgu yalnızca vault render'ında vardı (`vault.py::_source_claims`);
    arayüz "bu kaynak neyi iddia etti" sorusunu hiç soramıyordu. `superseded_by` burada
    döndürülüyor çünkü F34'ün dersi buydu: yerini almış bir claim, güncel olanla birebir aynı
    görünürse temporal versiyonlama kullanıcının gördüğü hiçbir şeyde yok demektir.

    `about_*_name` alanları claim'in graf'ta yalıtık olup olmadığını gösterir — Faz 11'de
    (F16) promote sırasında bu bağın atlanması sık bir hataydı, kaynak sayfasında görünür
    olması onarılması gerekeni görünür kılar."""
    conn = get_connection()
    if fetch_one(conn.execute("MATCH (s:Source {id: $id}) RETURN s.id AS id", {"id": source_id})) is None:
        raise HTTPException(status_code=404, detail="Kaynak bulunamadı")
    return fetch_all(
        conn.execute(
            "MATCH (:Source {id: $id})-[:ASSERTS]->(c:Claim) "
            "OPTIONAL MATCH (c)-[:ABOUT_ENTITY]->(en:Entity) "
            "OPTIONAL MATCH (c)-[:ABOUT_EVENT]->(ev:Event) "
            "OPTIONAL MATCH (newer:Claim)-[:SUPERSEDES]->(c) "
            "RETURN c.id AS id, c.text AS text, c.knowledge_state AS knowledge_state, "
            "c.confidence AS confidence, c.valid_from AS valid_from, c.valid_to AS valid_to, "
            "c.created_at AS created_at, en.id AS about_entity_id, en.name AS about_entity_name, "
            "ev.id AS about_event_id, ev.title AS about_event_title, "
            "newer.id AS superseded_by_claim_id "
            "ORDER BY c.valid_from DESC",
            {"id": source_id},
        )
    )


@router.get("/{source_id}/lineage")
def get_lineage(source_id: str) -> dict:
    """Bir Source'un tam lineage zincirini döner: ancestors (bu source'un türediği kaynaklar)
    ve descendants (bu source'tan türeyenler), her biri KAÇ HOP uzakta olduğuyla birlikte.

    Faz 13 düzeltmesi: bu docstring "kökten uzağa doğru sıralı" diyordu ama sorguda ne
    `ORDER BY` ne de bir derinlik alanı vardı — değişken uzunluklu bir yol üzerinde
    `DISTINCT`'in sırası tanımsız. Kimse fark etmemişti çünkü sonuç Faz 13'e kadar hiçbir
    arayüzde gösterilmiyordu. `depth` olmadan "zincir" gösterilemez, yalnızca küme
    gösterilebilirdi (Ajans → Site A → Site B sırası kaybolurdu)."""
    conn = get_connection()
    if fetch_one(conn.execute("MATCH (s:Source {id: $id}) RETURN s.id AS id", {"id": source_id})) is None:
        raise HTTPException(status_code=404, detail="Kaynak bulunamadı")

    # min(length(p)): iki kaynak arasında birden fazla türetme yolu varsa en kısası zincirdeki
    # yerini belirler.
    ancestors = fetch_all(
        conn.execute(
            "MATCH p = (s:Source {id: $id})-[:DERIVED_FROM*1..10]->(a:Source) "
            "RETURN a.id AS id, a.name AS name, a.url AS url, min(length(p)) AS depth "
            "ORDER BY depth",
            {"id": source_id},
        )
    )
    descendants = fetch_all(
        conn.execute(
            "MATCH p = (d:Source)-[:DERIVED_FROM*1..10]->(s:Source {id: $id}) "
            "RETURN d.id AS id, d.name AS name, d.url AS url, min(length(p)) AS depth "
            "ORDER BY depth",
            {"id": source_id},
        )
    )
    return {
        "source_id": source_id,
        "ancestors": ancestors,
        "descendants": descendants,
        "independent_root_id": resolve_independent_root(conn, source_id),
    }


@router.post("/{source_id}/derived-from")
@locked
def link_derived_from(source_id: str, payload: LineageLinkRequest) -> dict:
    """Faz 11 (F23): DERIVED_FROM ilişkisini kullanıcı kararıyla kurar.

    `method='MANUAL'` olarak işaretlenir — kararı sistemin mi insanın mı verdiği graf'ta ayırt
    edilebilir kalmalı (Auditability). Otomatik tespitle aynı şekilde, etkilenen claim'lerin
    confidence'ı yeniden hesaplanır: lineage independence terimini düşürür."""
    conn = get_connection()
    upstream_id = payload.upstream_source_id

    if source_id == upstream_id:
        raise HTTPException(status_code=422, detail="Bir kaynak kendinden türetilemez")
    for sid in (source_id, upstream_id):
        if fetch_one(conn.execute("MATCH (s:Source {id: $id}) RETURN s.id AS id", {"id": sid})) is None:
            raise HTTPException(status_code=404, detail=f"Kaynak bulunamadı: {sid}")

    # Döngü koruması: upstream zaten bu kaynaktan türemişse ters yönde bağ kurulamaz.
    cycle = fetch_one(
        conn.execute(
            "MATCH (:Source {id: $up})-[:DERIVED_FROM*1..10]->(:Source {id: $down}) RETURN 1 AS hit",
            {"up": upstream_id, "down": source_id},
        )
    )
    if cycle is not None:
        raise HTTPException(
            status_code=409,
            detail="Döngü: hedef kaynak zaten (doğrudan ya da dolaylı olarak) bu kaynaktan türetilmiş",
        )

    existing = fetch_one(
        conn.execute(
            "MATCH (:Source {id: $down})-[r:DERIVED_FROM]->(:Source {id: $up}) RETURN r.method AS method",
            {"down": source_id, "up": upstream_id},
        )
    )
    if existing is not None:
        raise HTTPException(status_code=409, detail=f"Bu köken ilişkisi zaten var ({label(LINEAGE_METHOD_LABELS, existing['method'])})")

    conn.execute(
        "MATCH (down:Source {id: $down}), (up:Source {id: $up}) "
        "CREATE (down)-[:DERIVED_FROM {method: 'MANUAL', similarity: 0.0, "
        "shared_agencies: $note, detected_at: $now}]->(up)",
        {"down": source_id, "up": upstream_id, "note": payload.note or "", "now": datetime.now(timezone.utc)},
    )

    affected_ids = _claims_touched_by_lineage(conn, source_id, upstream_id)
    for cid in affected_ids:
        _recompute_and_store(conn, cid)

    safe_render_vault(conn)
    return {
        "downstream_source_id": source_id,
        "upstream_source_id": upstream_id,
        "method": "MANUAL",
        "recomputed_claims": len(affected_ids),
    }


@router.delete("/{source_id}/derived-from/{upstream_source_id}", status_code=204)
@locked
def unlink_derived_from(source_id: str, upstream_source_id: str) -> None:
    """Yanlış kurulmuş bir lineage bağını kaldırır (F16'nın dersi: düzeltilemeyen veri kötü
    veridir). Kaynaklar silinmez, yalnızca aralarındaki ilişki kalkar."""
    conn = get_connection()
    existing = fetch_one(
        conn.execute(
            "MATCH (:Source {id: $down})-[r:DERIVED_FROM]->(:Source {id: $up}) RETURN r.method AS method",
            {"down": source_id, "up": upstream_source_id},
        )
    )
    if existing is None:
        raise HTTPException(status_code=404, detail="Köken ilişkisi bulunamadı")
    conn.execute(
        "MATCH (:Source {id: $down})-[r:DERIVED_FROM]->(:Source {id: $up}) DELETE r",
        {"down": source_id, "up": upstream_source_id},
    )
    for cid in _claims_touched_by_lineage(conn, source_id, upstream_source_id):
        _recompute_and_store(conn, cid)
    safe_render_vault(conn)
