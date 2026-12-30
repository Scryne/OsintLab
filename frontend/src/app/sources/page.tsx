"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { api } from "@/lib/api";
import { fmtInt, fmtScore, hostOf, matches } from "@/lib/format";
import { useApi } from "@/lib/use-api";
import { Page, PageHeader } from "@/components/desk/page";
import { CellBar, Table, Td, Th } from "@/components/desk/table";
import { LineageDetectDialog } from "@/components/forms/lineage-detect-dialog";
import { NewSourceDialog } from "@/components/forms/new-source-dialog";
import { Input } from "@/components/ui/input";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";

export default function SourcesPage() {
  const { data: sources, error, loading, reload } = useApi(() => api.sources.list(), []);
  const { data: claims } = useApi(() => api.claims.list(), []);
  const { data: schedules } = useApi(() => api.collectors.schedules(), []);
  const [query, setQuery] = useState("");

  const claimCount = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of claims ?? []) m.set(c.source_id, (m.get(c.source_id) ?? 0) + 1);
    return m;
  }, [claims]);
  const scanned = useMemo(() => new Set((schedules ?? []).filter((s) => s.active).map((s) => s.source_id)), [schedules]);
  const rows = useMemo(
    () =>
      (sources ?? [])
        .filter((s) => matches(query, s.name, s.source_type, s.url))
        .sort((a, b) => (claimCount.get(b.id) ?? 0) - (claimCount.get(a.id) ?? 0) || a.name.localeCompare(b.name, "tr")),
    [sources, query, claimCount]
  );
  const most = Math.max(1, ...claimCount.values());

  return (
    <Page>
      <PageHeader
        title={!sources ? "Kaynaklar" : sources.length ? `${fmtInt(sources.length)} kaynak, ${fmtInt(claims?.length)} iddia` : "Henüz kaynak yok"}
        lead="Aynı köke dayanan kaynaklar birbirini doğrulamaz. Bir kaynağın haberi nereden aldığını biliyorsan sayfasından köken bağını kur."
        actions={
          <>
            <LineageDetectDialog onDetected={reload} />
            <NewSourceDialog onCreated={reload} existingTypes={sources?.map((s) => s.source_type) ?? []} />
          </>
        }
      />
      <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Ad, tür ya da adres ara" aria-label="Kaynak ara" className="max-w-sm" />
      {loading && !sources && <SkeletonRows count={6} />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {sources && rows.length === 0 && (
        <EmptyState title={query ? "Eşleşen kaynak yok" : "Henüz kaynak yok"} description={query ? "Aramayı gevşet." : "İlk kaynağı eklediğinde ona dayanan iddialar burada sayılır."} />
      )}
      {rows.length > 0 && (
        <Table caption="Kaynaklar">
          <thead>
            <tr>
              <Th>Kaynak</Th>
              <Th>Tür</Th>
              <Th>Adres</Th>
              <Th>Tarama</Th>
              <Th num>Güvenilirlik</Th>
              <Th num>İddia</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.id}>
                <Td>
                  <Link href={`/sources/${s.id}`} className="font-medium hover:underline hover:decoration-line-strong hover:underline-offset-3">
                    {s.name}
                  </Link>
                </Td>
                <Td className="text-text-secondary">{s.source_type}</Td>
                <Td>
                  {s.url && (
                    <a href={s.url} target="_blank" rel="noreferrer noopener" title={s.url} className="text-text-secondary hover:text-foreground hover:underline">
                      {hostOf(s.url)}
                    </a>
                  )}
                </Td>
                <Td className="text-text-tertiary">{scanned.has(s.id) ? <span className="text-text-secondary">otomatik</span> : "yok"}</Td>
                <Td num>
                  {fmtScore(s.reliability)}
                  <CellBar value={s.reliability} max={1} />
                </Td>
                <Td num>
                  {claims ? fmtInt(claimCount.get(s.id) ?? 0) : "–"}
                  <CellBar value={claimCount.get(s.id) ?? 0} max={most} />
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Page>
  );
}
