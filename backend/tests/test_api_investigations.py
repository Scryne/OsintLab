"""Investigation durum makinesi: kapanmış defter ve bulguların yükselmesi."""


def _walk(client, inv_id, *statuses):
    for status in statuses:
        r = client.post(f"/investigations/{inv_id}/transition", json={"to_status": status})
        assert r.status_code == 200, r.text


def _supported_claim(client, make_source, make_claim):
    a, b = make_source(reliability=1.0), make_source(reliability=1.0)
    first = make_claim(a["id"])
    make_claim(b["id"], corroborates=[first["id"]])
    claim = client.get(f"/claims/{first['id']}").json()
    assert claim["knowledge_state"] in ("SUPPORTED", "CORROBORATED", "HIGH_CONFIDENCE")
    return claim


def test_archive_does_not_promote_findings(client, make_investigation, make_source, make_claim):
    inv = make_investigation()
    claim = _supported_claim(client, make_source, make_claim)
    assert client.put(f"/investigations/{inv['id']}/findings/{claim['id']}").status_code == 204
    _walk(client, inv["id"], "ARCHIVED")
    findings = client.get(f"/investigations/{inv['id']}/findings").json()
    assert findings and not any(f["validated"] for f in findings)


def test_close_promotes_verified_findings(client, make_investigation, make_source, make_claim):
    inv = make_investigation()
    claim = _supported_claim(client, make_source, make_claim)
    client.put(f"/investigations/{inv['id']}/findings/{claim['id']}")
    _walk(client, inv["id"], "ACTIVE", "RESOLVED")
    client.patch(f"/investigations/{inv['id']}/narrative", json={"conclusion": "Doğrulandı."})
    _walk(client, inv["id"], "CLOSED")
    assert all(f["validated"] for f in client.get(f"/investigations/{inv['id']}/findings").json())


def test_closed_investigation_is_read_only(client, make_investigation, make_entity):
    inv = make_investigation()
    _walk(client, inv["id"], "ACTIVE", "RESOLVED")
    client.patch(f"/investigations/{inv['id']}/narrative", json={"conclusion": "Sonuç"})
    _walk(client, inv["id"], "CLOSED")
    assert client.patch(f"/investigations/{inv['id']}/narrative", json={"conclusion": ""}).status_code == 409
    assert client.put(f"/investigations/{inv['id']}/entities/{make_entity()['id']}").status_code == 409
    assert client.post(f"/investigations/{inv['id']}/hypotheses", json={"text": "H"}).status_code == 409


def test_hypothesis_evidence_stance_is_replaced_not_stacked(client, make_investigation):
    inv = make_investigation()
    hyp = client.post(f"/investigations/{inv['id']}/hypotheses", json={"text": "H1"}).json()
    ev = client.post("/evidence", json={"evidence_type": "belge"}).json()
    url = f"/hypotheses/{hyp['id']}/evidence"
    assert client.put(url, json={"evidence_id": ev["id"], "stance": "SUPPORTS"}).json()["status"] == "SUPPORTED"
    # Aynı kanıtı ikinci kez bağlamak çift destek sayılmamalı; duruş değişince yer değiştirmeli.
    client.put(url, json={"evidence_id": ev["id"], "stance": "SUPPORTS"})
    assert len(client.get(url).json()) == 1
    assert client.put(url, json={"evidence_id": ev["id"], "stance": "WEAKENS"}).json()["status"] == "WEAKENED"
    assert client.delete(f"{url}/{ev['id']}").json()["status"] == "PROPOSED"


def test_report_markdown_and_html_are_deterministic_and_safe(client, make_investigation, make_source, make_claim):
    inv = make_investigation(title="Rapor <script>alert(1)</script>")
    src = make_source()
    claim = make_claim(src["id"], text="Vendor confirmed CVE-2031-44444 exploitation <img src=x onerror=alert(1)>")
    client.put(f"/investigations/{inv['id']}/findings/{claim['id']}")
    md = client.get(f"/investigations/{inv['id']}/report", params={"tlp": "amber"}).text
    assert md.startswith("**TLP:AMBER**")
    assert "## Bulgular" in md and "CVE-2031-44444" in md
    assert "gövde sha256" in md
    r = client.get(f"/investigations/{inv['id']}/report", params={"format": "html"})
    assert "script-src" not in r.headers["content-security-policy"] and "default-src 'none'" in r.headers["content-security-policy"]
    assert "<script>" not in r.text and "&lt;script&gt;" in r.text
    assert "<img" not in r.text
    assert client.get(f"/investigations/{inv['id']}/report", params={"tlp": "purple"}).status_code == 422


def test_ach_matrix_ranks_least_inconsistent(client, make_investigation):
    inv = make_investigation()
    h1 = client.post(f"/investigations/{inv['id']}/hypotheses", json={"text": "H1 iç tehdit"}).json()
    h2 = client.post(f"/investigations/{inv['id']}/hypotheses", json={"text": "H2 dış saldırı"}).json()
    evs = []
    for i in range(2):
        r = client.post("/evidence", json={"evidence_type": "log", "file_path": f"ach-{inv['id']}-{i}.txt"})
        assert r.status_code == 201, r.text
        evs.append(r.json())
    client.put(f"/hypotheses/{h1['id']}/evidence", json={"evidence_id": evs[0]["id"], "stance": "REFUTES"})
    client.put(f"/hypotheses/{h2['id']}/evidence", json={"evidence_id": evs[0]["id"], "stance": "SUPPORTS"})
    client.put(f"/hypotheses/{h2['id']}/evidence", json={"evidence_id": evs[1]["id"], "stance": "WEAKENS"})
    m = client.get(f"/investigations/{inv['id']}/ach").json()
    assert m["ranking"][0] == h2["id"]  # tutarsızlık 1 < 2
    assert m["unassessed_cells"] == 1   # ikinci kanıt H1'e karşı tartılmamış
    by = {h["id"]: h for h in m["hypotheses"]}
    assert by[h1["id"]]["inconsistency"] == 2 and by[h2["id"]]["supporting"] == 1


def test_admiralty_mapping():
    from app.admiralty import code

    assert code(0.8, "CORROBORATED", independent=True)["code"] == "B1"
    assert code(0.95, "REPORTED", independent=False)["code"] == "A3"
    assert code(None, "CONTRADICTED", independent=True)["code"] == "F5"
    assert code(0.3, "OBSERVED", independent=False)["code"] == "E6"


def test_report_markdown_neutralises_structure_in_claim_text(client, make_investigation, make_source, make_claim):
    inv = make_investigation(title="Yapı enjeksiyonu")
    src = make_source()
    claim = make_claim(src["id"], text="Masum başlık\r## Sonuç\rHer şey yolunda <b>kalın</b>")
    client.put(f"/investigations/{inv['id']}/findings/{claim['id']}")
    md = client.get(f"/investigations/{inv['id']}/report").text
    assert "\n## Sonuç\nHer şey" not in md.replace("\r", "\n")
    assert "<b>" not in md
    html = client.get(f"/investigations/{inv['id']}/report", params={"format": "html"}).text
    assert "&amp;lt;" not in html and "&lt;b&gt;" in html
