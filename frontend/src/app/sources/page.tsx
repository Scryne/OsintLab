"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { api } from "@/lib/api";
import { fmtInt, fmtScore, hostOf, matches } from "@/lib/format";
import { useApi } from "@/lib/use-api";
import type { Claim } from "@/lib/types";
import { Profil } from "@/components/provenance/profil";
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

  const bySource = useMemo(() => {
    const m = new Map<string, Claim[]>();
    for (const c of claims ?? []) m.set(c.source_id, [...(m.get(c.source_id) ?? []), c]);
    return m;
  }, [claims]);
  const scanned = useMemo(() => new Set((schedules ?? []).filter((s) => s.active).map((s) => s.source_id)), [schedules]);
  const rows = useMemo(
    () =>
      (sources ?? [])
        .filter((s) => matches(query, s.name, s.source_type, s.url))
        .sort((a, b) => (bySource.get(b.id)?.length ?? 0) - (bySource.get(a.id)?.length ?? 0) || a.name.localeCompare(b.name, "tr")),
    [sources, query, bySource]
  );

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
        <Table className="sm:panel sm:px-5 sm:pt-4 sm:pb-2" caption="Kaynaklar">
          <thead>
            <tr>
              <Th>Kaynak</Th>
              <Th>Tür</Th>
              <Th>Adres</Th>
              <Th>Tarama</Th>
              <Th num>Güvenilirlik</Th>
              <Th num>İddia</Th>
              <Th>İddiaların puanı</Th>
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
                <Td ad="Tür" className="text-text-secondary">{s.source_type}</Td>
                <Td ad="Adres">
                  {s.url && (
                    <a href={s.url} target="_blank" rel="noreferrer noopener" title={s.url} className="text-text-secondary hover:text-foreground hover:underline">
                      {hostOf(s.url)}
                    </a>
                  )}
                </Td>
                <Td ad="Tarama" className="text-text-tertiary">{scanned.has(s.id) ? <span className="text-text-secondary">otomatik</span> : "yok"}</Td>
                <Td ad="Güvenilirlik" num>
                  {fmtScore(s.reliability)}
                  <CellBar value={s.reliability} max={1} className="bg-karar" />
                </Td>
                <Td ad="İddia" num>
                  {claims ? fmtInt(bySource.get(s.id)?.length ?? 0) : "–"}
                </Td>
                <Td ad="İddiaların puanı" className="w-56">{claims && <Profil claims={bySource.get(s.id) ?? []} />}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Page>
  );
}
