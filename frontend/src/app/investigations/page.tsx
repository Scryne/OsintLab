"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { api } from "@/lib/api";
import { fmtInt, fmtRelative, matches } from "@/lib/format";
import { statusLabel } from "@/lib/labels";
import { useApi } from "@/lib/use-api";
import type { Investigation } from "@/lib/types";
import { Profil } from "@/components/provenance/profil";
import { Page, PageHeader } from "@/components/desk/page";
import { NewInvestigationDialog } from "@/components/forms/new-investigation-dialog";
import { Input } from "@/components/ui/input";
import { Skeleton, SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";

const OPEN = ["OPEN", "ACTIVE", "PAUSED"];

export default function InvestigationsPage() {
  const { data, error, loading, reload } = useApi(() => api.investigations.list(), []);
  const [query, setQuery] = useState("");
  const rows = useMemo(
    () =>
      (data ?? [])
        .filter((i) => matches(query, i.title, i.research_question))
        .sort((a, b) => Number(OPEN.includes(b.status)) - Number(OPEN.includes(a.status)) || b.updated_at.localeCompare(a.updated_at)),
    [data, query]
  );
  const open = data?.filter((i) => OPEN.includes(i.status)).length ?? 0;
  return (
    <Page>
      <PageHeader
        title={!data ? "Soruşturmalar" : open ? `${fmtInt(open)} açık soruşturma` : data.length ? "Açık soruşturma yok" : "Henüz soruşturma yok"}
        lead="Her soruşturma bir soruyla başlar, kanıta dayanan bulgularla ilerler ve yazılmış bir sonuçla kapanır."
        actions={<NewInvestigationDialog />}
      />
      {(data?.length ?? 0) > 6 && <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Başlık ya da soru ara" aria-label="Soruşturma ara" className="max-w-sm" />}
      {loading && !data && <SkeletonRows count={4} />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {data && rows.length === 0 && (
        <EmptyState title={query ? "Eşleşen soruşturma yok" : "Cevap aradığın ilk soruyu yaz"} description={query ? "Aramayı gevşet." : "Kapsamını, hipotezlerini, bulgularını ve raporunu burada takip edersin."} />
      )}
      {rows.length > 0 && (
        <ul className="flex flex-col gap-3">
          {rows.map((i) => (
            <Dosya key={i.id} item={i} />
          ))}
        </ul>
      )}
    </Page>
  );
}

/** Dosyanın kendisi: sorusu, durumu ve iddialarının ne kadar dolduğu. */
function Dosya({ item }: { item: Investigation }) {
  const { data } = useApi(() => api.investigations.workspace(item.id), [item.id, item.updated_at]);
  const done = data ? Object.values(data.steps).filter(Boolean).length : 0;
  return (
    <li className="panel group relative grid gap-x-10 gap-y-4 p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="min-w-0">
        <h2 className="text-xl leading-snug font-medium text-pretty wrap-anywhere">
          <Link href={`/investigations/${item.id}`} className="after:absolute after:inset-0 after:rounded-2xl group-hover:underline group-hover:decoration-line-strong group-hover:underline-offset-4">
            {item.research_question}
          </Link>
        </h2>
        <p className="mt-2 flex flex-wrap gap-x-4 text-text-secondary">
          <span>{item.title}</span>
          <span className="font-medium text-foreground">{statusLabel("investigation", item.status)}</span>
          <span className="text-text-tertiary">{fmtRelative(item.updated_at)} güncellendi</span>
        </p>
      </div>
      {data ? (
        <div className="min-w-0">
          <Profil claims={data.claims} max={32} className="h-12" />
          <p className="mt-2 text-sm text-text-tertiary tabular-nums">
            {fmtInt(data.claims.length)} iddia, {fmtInt(data.sources.length)} kaynak, {fmtInt(data.evidence.length)} kanıt bağı. On adımın {done} tanesi dolu.
          </p>
        </div>
      ) : (
        <Skeleton className="h-16 w-full" />
      )}
    </li>
  );
}
