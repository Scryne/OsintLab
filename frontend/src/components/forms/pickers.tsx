"use client";

import { useMemo } from "react";
import { api } from "@/lib/api";
import { fileName, firstLine, fmtDate, fmtScore } from "@/lib/format";
import { entityTypeLabel, statusLabel } from "@/lib/labels";
import type { Claim } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { SearchablePicker, type PickerItem } from "@/components/forms/searchable-picker";

type Base = { id: string; "aria-label"?: string };
type One = Base & { multiple?: false; value: string | null; onChange: (id: string | null) => void };
type Many = Base & { multiple: true; value: string[]; onChange: (ids: string[]) => void };

/** Kaydı kendisi çeken seçim alanları. Diyaloğun içinde kurulduğu için kapalıyken istek atmaz;
 * liste gelmezse "kayıt yok" değil hata söyler. */
function Loaded({ items, loading, error, onRetry, noun, ...one }: (One | Many) & { items: PickerItem[]; loading: boolean; error: Error | null; onRetry: () => void; noun: string }) {
  if (error) {
    return (
      <p role="alert" className="text-[0.8125rem] text-priority-critical-text">
        {noun} listesi alınamadı: {error.message}{" "}
        <button type="button" onClick={onRetry} className="link">
          Yeniden dene
        </button>
      </p>
    );
  }
  return <SearchablePicker {...one} items={items} placeholder={loading ? "Liste yükleniyor…" : `${noun} ara`} loading={loading} />;
}

const claimMeta = (c: Claim) => `${statusLabel("knowledge", c.knowledge_state)} ${fmtScore(c.confidence)}, ${fmtDate(c.valid_from)}`;

/** `rank` listeyi sıralar ve notunu verir: küçük sıra başa gelir, `null` kaydı gizler. */
export function ClaimPicker({ rank, ...one }: (One | Many) & { rank?: (c: Claim) => { order: number; note?: string } | null }) {
  const { data, loading, error, reload } = useApi(() => api.claims.list(), []);
  const items = useMemo(
    () =>
      (data ?? [])
        .map((c) => ({ c, r: rank ? rank(c) : { order: 0 } }))
        .filter((x): x is { c: Claim; r: { order: number; note?: string } } => x.r !== null)
        .sort((a, b) => a.r.order - b.r.order)
        .map(({ c, r }) => ({ id: c.id, label: firstLine(c.text, 140), sublabel: r.note ? `${r.note}, ${claimMeta(c)}` : claimMeta(c) })),
    [data, rank]
  );
  return <Loaded {...one} items={items} loading={loading} error={error} onRetry={reload} noun="İddia" />;
}

export function EntityPicker({ exclude, ...one }: One & { exclude?: string[] }) {
  const { data, loading, error, reload } = useApi(() => api.entities.list(), []);
  const items = (data ?? [])
    .filter((e) => !exclude?.includes(e.id))
    .map((e) => ({ id: e.id, label: e.name, sublabel: [entityTypeLabel(e.entity_type), ...e.aliases].join(", ") }));
  return <Loaded {...one} items={items} loading={loading} error={error} onRetry={reload} noun="Varlık" />;
}

export function EventPicker({ exclude, ...one }: One & { exclude?: string[] }) {
  const { data, loading, error, reload } = useApi(() => api.events.list(), []);
  const items = (data ?? []).filter((e) => !exclude?.includes(e.id)).map((e) => ({ id: e.id, label: e.title, sublabel: e.event_type }));
  return <Loaded {...one} items={items} loading={loading} error={error} onRetry={reload} noun="Olay" />;
}

export function SourcePicker({ exclude, ...one }: One & { exclude?: string[] }) {
  const { data, loading, error, reload } = useApi(() => api.sources.list(), []);
  const items = (data ?? []).filter((s) => !exclude?.includes(s.id)).map((s) => ({ id: s.id, label: s.name, sublabel: s.source_type }));
  return <Loaded {...one} items={items} loading={loading} error={error} onRetry={reload} noun="Kaynak" />;
}

export function EvidencePicker(one: One | Many) {
  const { data, loading, error, reload } = useApi(() => api.evidence.list(), []);
  const items = (data ?? []).map((e) => ({ id: e.id, label: e.file_path ? fileName(e.file_path) : e.evidence_type, sublabel: e.file_path ? e.evidence_type : fmtDate(e.created_at) }));
  return <Loaded {...one} items={items} loading={loading} error={error} onRetry={reload} noun="Kanıt" />;
}
