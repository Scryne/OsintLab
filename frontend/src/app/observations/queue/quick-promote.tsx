"use client";

import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import { errText, firstLine } from "@/lib/format";
import { entityTypeLabel } from "@/lib/labels";
import { useApi } from "@/lib/use-api";
import type { ObservationPromoteResult, QueueItem } from "@/lib/types";
import { SearchablePicker } from "@/components/forms/searchable-picker";
import { TypeCombo } from "@/components/forms/type-combo";
import { ConfidenceRuler, SUPPORTED_THRESHOLD } from "@/components/provenance/confidence";
import { ProvenanceBlock } from "@/components/provenance/provenance-label";
import { SingleSourceNote } from "@/components/provenance/single-source-note";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toast";

/** Terfi kısa yolu: kaynak ve varlık önerilir, karar kullanıcının (Design Principle #7). Kanıt,
 * çelişki, yerine geçme ve olay bağı Gözlemler sayfasındaki tam formda. */
export function QuickPromote({ item, onDone, children }: { item: QueueItem; onDone: () => void; children?: React.ReactNode }) {
  const toast = useToast();
  const sources = useApi(() => api.sources.list(), []);
  const entities = useApi(() => api.entities.list(), []);
  const [sourceId, setSourceId] = useState<string | null>(item.suggested_source_id);
  const [entityId, setEntityId] = useState<string | null>(item.suggested_entity_id);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ObservationPromoteResult | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!sourceId || busy) return;
    setBusy(true);
    try {
      setResult(await api.observations.promote(item.id, { source_id: sourceId, about_entity_id: entityId, about_event_id: null }));
    } catch (err) {
      toast(errText(err, "Terfi tamamlanamadı."), "error");
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    const { claim } = result;
    return (
      <div role="status" className="flex flex-col gap-4">
        <h3 className="section-title">Gözlem iddiaya dönüştü</h3>
        <p className="leading-snug text-pretty">{firstLine(claim.text)}</p>
        <ConfidenceRuler state={claim.knowledge_state} confidence={claim.confidence} />
        {claim.confidence < SUPPORTED_THRESHOLD && <SingleSourceNote />}
        {result.why_matters.length > 0 && (
          <ProvenanceBlock type="SYSTEM_INFERENCE">
            <ul className="flex flex-col gap-1.5">
              {result.why_matters.map((r) => (
                <li key={r.text}>{r.text}</li>
              ))}
            </ul>
          </ProvenanceBlock>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Button autoFocus onClick={onDone}>
            Sıradaki kayıt
          </Button>
          <Button variant="outline" nativeButton={false} render={<Link href={`/claims/view?id=${encodeURIComponent(claim.id)}`} />}>
            İddiayı aç
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="terfi-kaynak">
            Kaynak
            {sourceId && sourceId === item.suggested_source_id && <span className="font-normal text-text-tertiary">öneri: adresten</span>}
          </Label>
          <SearchablePicker
            id="terfi-kaynak"
            items={(sources.data ?? []).map((s) => ({ id: s.id, label: s.name, sublabel: s.source_type }))}
            value={sourceId}
            onChange={setSourceId}
            placeholder="Kaynak ara"
          />
          {!sourceId && item.host && (
            <CreateSource
              host={item.host}
              onCreated={(id) => {
                setSourceId(id);
                sources.reload();
              }}
            />
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="terfi-varlik">
            Hakkında (varlık)
            {entityId && entityId === item.suggested_entity_id && <span className="font-normal text-text-tertiary">öneri: metinde geçiyor</span>}
          </Label>
          <SearchablePicker
            id="terfi-varlik"
            items={(entities.data ?? []).map((e) => ({ id: e.id, label: e.name, sublabel: entityTypeLabel(e.entity_type) }))}
            value={entityId}
            onChange={setEntityId}
            placeholder="Varlık ara"
          />
          {!entityId && (
            <p className="text-[0.8125rem] leading-snug text-priority-medium-text">Varlığa bağlanmayan iddia hiçbir varlık sayfasında görünmez.</p>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button id="terfi-onay" type="submit" disabled={busy || !sourceId}>
          {busy ? "Terfi ettiriliyor…" : "İddiaya terfi ettir"} <Kbd>T</Kbd>
        </Button>
        {children}
        <Link href={`/observations?ids=${item.id}`} className="link ml-auto text-[0.8125rem] text-text-secondary">
          Kanıt, olay ya da çelişki eklemek için tam form
        </Link>
      </div>
    </form>
  );
}

/** Kuyruktan çıkmadan kaynak kaydı açar. Güvenilirlik 0,5 ile başlar; değerini kullanıcı verir. */
function CreateSource({ host, onCreated }: { host: string; onCreated: (id: string) => void }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(host);
  const [type, setType] = useState("haber sitesi");
  const [reliability, setReliability] = useState("0.5");
  const [saving, setSaving] = useState(false);
  const value = Number(reliability);
  const valid = name.trim() !== "" && reliability !== "" && value >= 0 && value <= 1;

  if (!open) {
    return (
      <button type="button" className="link self-start text-[0.8125rem] text-text-secondary" onClick={() => setOpen(true)}>
        {host} için kaynak kaydı aç
      </button>
    );
  }

  async function save() {
    if (!valid || saving) return;
    setSaving(true);
    try {
      const source = await api.sources.create({ name: name.trim(), source_type: type.trim() || "haber sitesi", url: `https://${host}`, reliability: value });
      toast(`Kaynak eklendi: ${source.name}`, "success");
      onCreated(source.id);
    } catch (err) {
      toast(errText(err, "Kaynak eklenemedi."), "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-3 border-l border-line-strong pl-3">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="yeni-kaynak-ad">Kaynağın adı</Label>
        <Input id="yeni-kaynak-ad" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="yeni-kaynak-tur">Tür</Label>
        <TypeCombo id="yeni-kaynak-tur" value={type} onChange={setType} suggestions={["haber sitesi", "resmi açıklama", "sosyal medya", "blog", "rapor"]} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="yeni-kaynak-guven">Güvenilirlik, 0 ile 1 arası</Label>
        <Input id="yeni-kaynak-guven" type="number" min={0} max={1} step={0.05} value={reliability} aria-invalid={!valid} onChange={(e) => setReliability(e.target.value)} />
      </div>
      <div className="flex gap-2">
        <Button type="button" size="sm" variant="secondary" onClick={save} disabled={saving || !valid}>
          {saving ? "Ekleniyor…" : "Kaynağı ekle"}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
          Vazgeç
        </Button>
      </div>
    </div>
  );
}
