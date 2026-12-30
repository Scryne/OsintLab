"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { fmtInt } from "@/lib/format";
import { entityTypeLabel } from "@/lib/labels";
import type { EntityGraphData } from "@/lib/types";
import { KIND_LABELS, relationLabel, selectorHref, type SelectorKind } from "@/lib/types-pivot";
import { useApi } from "@/lib/use-api";
import { ForceGraph } from "@/components/graph/force-graph";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";

/** Seçicinin iki adımlık çevresi: seçiciler daire, bağlı varlıklar kare. */
export function PivotGraphView({ selectorId }: { selectorId: string }) {
  const router = useRouter();
  const { data, error, loading, reload } = useApi(() => api.selectors.graph(selectorId, 2), [selectorId]);

  const graph: EntityGraphData = useMemo(() => {
    if (!data) return { nodes: [], edges: [] };
    const degree = new Map<string, number>();
    for (const e of data.edges) {
      degree.set(e.source, (degree.get(e.source) ?? 0) + 1);
      degree.set(e.target, (degree.get(e.target) ?? 0) + 1);
    }
    return {
      nodes: data.nodes.map((n) => ({
        id: n.id,
        kind: n.type === "entity" ? "event" : "entity",
        label: n.value.length > 34 ? `${n.value.slice(0, 32)}…` : n.value,
        entity_type: n.type === "entity" ? entityTypeLabel(n.entity_type ?? "Entity") : KIND_LABELS[n.kind as SelectorKind],
        degree: degree.get(n.id) ?? 0,
        knowledge_state: null,
        confidence: null,
      })),
      edges: data.edges.map((e) => ({ source: e.source, target: e.target, kind: e.relation === "belongs_to" ? "involved_in" : "relation", label: relationLabel(e.relation) })),
    };
  }, [data]);

  if (loading && !data) return <Skeleton className="h-80 w-full" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data || data.nodes.length <= 1) {
    return <EmptyState title="Henüz bağlantı yok" description="Dış kaynaklara sordukça (DNS, sertifika, RDAP) bu seçiciden ötekilere giden bağlar burada belirir." />;
  }
  return (
    <div>
      <p className="mb-2 text-[0.8125rem] text-text-tertiary">
        İki adım içinde {fmtInt(data.nodes.length)} kayıt, {fmtInt(data.edges.length)} bağ{data.truncated ? ". İlk 150 kayıtta kesildi" : ""}.
      </p>
      <ForceGraph data={graph} onSelect={(n) => router.push(n.id.startsWith("entity:") ? `/entities/${n.id.slice(7)}` : selectorHref(n.id))} />
    </div>
  );
}
