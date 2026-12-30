"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { api } from "@/lib/api";
import { fmtInt, fmtRelative, matches } from "@/lib/format";
import { statusLabel } from "@/lib/labels";
import { useApi } from "@/lib/use-api";
import { Page, PageHeader } from "@/components/desk/page";
import { NewInvestigationDialog } from "@/components/forms/new-investigation-dialog";
import { Input } from "@/components/ui/input";
import { SkeletonRows } from "@/components/ui/skeleton";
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
        <ul className="divide-y divide-line border-y border-line">
          {rows.map((i) => (
            <li key={i.id}>
              <Link href={`/investigations/${i.id}`} className="group grid gap-x-8 gap-y-1 py-4 md:grid-cols-[minmax(0,1fr)_9rem_9rem]">
                <span className="min-w-0">
                  <span className="block font-display text-lg leading-snug font-medium text-pretty break-words group-hover:underline group-hover:decoration-line-strong group-hover:underline-offset-4">{i.research_question}</span>
                  <span className="mt-1 block text-text-secondary">{i.title}</span>
                </span>
                <span className="text-text-secondary">{statusLabel("investigation", i.status)}</span>
                <span className="text-[0.8125rem] text-text-tertiary">{fmtRelative(i.updated_at)} güncellendi</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
