"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { fmtInt } from "@/lib/format";
import type { GraphEdge, GraphNode } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { Page, PageHeader, Section } from "@/components/desk/page";
import { KimeBagli } from "@/components/graph/kime-bagli";
import { ForceGraph } from "@/components/graph/force-graph";
import { Button } from "@/components/ui/button";
import { Choices } from "@/components/ui/choice";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";

const hrefOf = (n: GraphNode) => (n.kind === "event" ? `/events/${n.id}` : `/entities/${n.id}`);
const EDGE_GROUPS: { kind: GraphEdge["kind"]; title: string }[] = [
  { kind: "relation", title: "Kurulan ilişkiler" },
  { kind: "involved_in", title: "Olaylara karışanlar" },
  { kind: "same_as", title: "Aynı varlık sayılanlar" },
];

export default function GraphPage() {
  const router = useRouter();
  const { data, error, loading, reload } = useApi(() => api.entities.graph(), []);
  const [mode, setMode] = useState<"focus" | "net">("focus");
  const [filter, setFilter] = useState<"connected" | "all">("connected");

  const view = useMemo(() => {
    if (!data) return { nodes: [], edges: [] };
    if (filter === "all") return data;
    // Bağsız düğümler çizimi okunmaz yapar; varsayılan görünümde yer almazlar.
    const nodes = data.nodes.filter((n) => n.degree > 0);
    const ids = new Set(nodes.map((n) => n.id));
    return { nodes, edges: data.edges.filter((e) => ids.has(e.source) && ids.has(e.target)) };
  }, [data, filter]);
  const byId = useMemo(() => new Map(view.nodes.map((n) => [n.id, n])), [view]);
  const lonely = data?.nodes.filter((n) => n.degree === 0).length ?? 0;
  const relations = data?.edges.filter((e) => e.kind === "relation").length ?? 0;

  return (
    <Page>
      <PageHeader
        title={!data ? "Graf" : !data.edges.length ? "Henüz kurulmuş bağ yok" : `${fmtInt(data.nodes.length - lonely)} kayıt birbirine ${fmtInt(data.edges.length)} bağla bağlı`}
        lead={data?.edges.length ? `Bağların ${fmtInt(relations)} tanesi senin kurduğun ilişki. ${lonely ? `${fmtInt(lonely)} kaydın henüz bağı yok.` : "Bağsız kayıt yok."}` : undefined}
        actions={
          <Button variant="outline" nativeButton={false} render={<Link href="/entities/relations" />}>
            İlişki adayları
          </Button>
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <Choices
          label="Görünüm"
          value={mode}
          onChange={setMode}
          options={[
            { value: "focus", label: "Tek kayıt" },
            { value: "net", label: "Bütün ağ" },
          ]}
        />
        {mode === "net" ? <Legend /> : <p className="text-sm text-text-tertiary">En güvenilir ilişki üstte. Kesik çizgi: aynı varlık sayılan. Bir komşuya bas, odak ona geçsin.</p>}
      </div>
      {mode === "net" && (
        <Choices
          label="Gösterilen kayıtlar"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "connected", label: "Bağı olanlar", count: data ? data.nodes.length - lonely : undefined },
            { value: "all", label: "Hepsi", count: data?.nodes.length },
          ]}
        />
      )}
      {loading && !data && <Skeleton className="h-[420px] w-full" />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {data && view.nodes.length === 0 && <EmptyState title="Gösterilecek bağ yok" description="İlişki adaylarından ilk bağı kur ya da bir olaya varlık bağla." />}
      {view.nodes.length > 0 && (
        <>
          {mode === "focus" ? <><h2 className="sr-only">Seçili kaydın bağları</h2><KimeBagli className="panel p-4 sm:p-5" data={view} /></> : <ForceGraph data={view} onSelect={(n) => router.push(hrefOf(n))} />}
          {/* Çizim tek erişim yolu değil: aynı bağlar liste olarak da okunur. */}
          <div className="grid items-start gap-5 xl:grid-cols-2">
            {EDGE_GROUPS.map(({ kind, title }) => {
              const edges = view.edges.filter((e) => e.kind === kind && byId.has(e.source) && byId.has(e.target));
              if (!edges.length) return null;
              return (
                <Section key={kind} title={title} count={edges.length}>
                  <ul className="-mt-3 divide-y divide-line">
                    {edges.map((e) => {
                      const [s, t] = [byId.get(e.source)!, byId.get(e.target)!];
                      return (
                        <li key={`${e.source}-${e.target}-${e.label}`} className="flex flex-wrap items-baseline gap-x-2.5 py-2">
                          <Link href={hrefOf(s)} className="inline-block py-0.5 font-medium hover:underline">
                            {s.label}
                          </Link>
                          <span className="text-text-tertiary">{e.label}</span>
                          <Link href={hrefOf(t)} className="inline-block py-0.5 font-medium hover:underline">
                            {t.label}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </Section>
              );
            })}
          </div>
        </>
      )}
    </Page>
  );
}

function Legend() {
  const line = (cls: string, dash?: string) => (
    <svg aria-hidden width="24" height="8">
      <line x1="0" x2="24" y1="4" y2="4" className={cls} strokeWidth="1.5" strokeDasharray={dash} />
    </svg>
  );
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-text-secondary">
      <li className="flex items-center gap-2">
        <span aria-hidden className="size-2.5 rounded-full bg-text-secondary" /> varlık
      </li>
      <li className="flex items-center gap-2">
        <span aria-hidden className="size-2.5 rounded-full bg-karar" /> olay, rengi güveni
      </li>
      <li className="flex items-center gap-2">{line("stroke-text-secondary")} ilişki</li>
      <li className="flex items-center gap-2">{line("stroke-line-strong")} olaya karışma</li>
      <li className="flex items-center gap-2">{line("stroke-text-tertiary", "4 4")} aynı varlık</li>
    </ul>
  );
}
