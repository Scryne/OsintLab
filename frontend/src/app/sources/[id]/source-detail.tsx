"use client";

import Link from "next/link";
import { api } from "@/lib/api";
import { firstLine, fmtDate, fmtInt, fmtScore, hostOf } from "@/lib/format";
import type { LineageNode, Source } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { Columns, FactList, Page, PageHeader, Section } from "@/components/desk/page";
import { useWatch, WatchButton } from "@/components/desk/watch-button";
import { LineageDialog } from "@/components/forms/lineage-dialog";
import { ScanScheduleList } from "@/components/forms/scan-schedules";
import { ClaimLine, ConfidenceDistribution } from "@/components/provenance/confidence";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { SkeletonDetail, SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";

export function SourceDetail({ sourceId }: { sourceId: string }) {
  const { data: source, error, loading, reload } = useApi(() => api.sources.get(sourceId), [sourceId]);
  const lineage = useApi(() => api.sources.lineage(sourceId), [sourceId]);
  const claims = useApi(() => api.sources.claims(sourceId), [sourceId]);
  const watch = useWatch("Source", sourceId);

  if (loading && !source) return <SkeletonDetail />;
  if (error) return <Page><ErrorState error={error} onRetry={reload} /></Page>;
  if (!source) return null;

  const live = (claims.data ?? []).filter((c) => !c.superseded_by_claim_id && !c.valid_to);
  const ancestors = lineage.data?.ancestors ?? [];

  return (
    <Page>
      <PageHeader
        back={{ href: "/sources", label: "Kaynaklar" }}
        record={source.name}
        title={source.name}
        lead={
          // Köken okunmadan "bağımsız" demek yanlış bir menşe beyanı olurdu.
          lineage.error ? "Kökeni okunamadı, bağımsız olup olmadığı bilinmiyor." : !lineage.data ? "Köken yükleniyor…" : ancestors.length ? `Türetilmiş kaynak: haberi ${ancestors.map((a) => a.name).join(", ")} üzerinden aktarıyor.` : "Bilinen bir üst kaynağı yok, bağımsız tanık sayılıyor."
        }
        actions={<WatchButton watch={watch} targetType="Source" targetId={sourceId} />}
      />
      <Columns
        main={
          <>
            <Section title="İddialar" count={claims.data?.length}>
              {claims.error && <ErrorState error={claims.error} onRetry={claims.reload} />}
              {claims.loading && !claims.data && <SkeletonRows count={6} />}
              {claims.data?.length === 0 && <EmptyState title="Bu kaynağa dayanan iddia yok" description="Kuyruktaki bir gözlemi bu kaynakla terfi ettirdiğinde burada görünür." />}
              {live.length > 2 && <ConfidenceDistribution claims={live} height={56} className="mb-4" />}
              <ul className="divide-y divide-line">
                {claims.data?.map((c) => (
                  <li key={c.id}>
                    <ClaimLine
                      id={c.id}
                      text={firstLine(c.text)}
                      state={c.knowledge_state}
                      confidence={c.confidence}
                      superseded={!!c.superseded_by_claim_id}
                      meta={[c.about_entity_name ?? c.about_event_title ?? "hiçbir kayda bağlı değil", fmtDate(c.valid_from)].join(", ")}
                    />
                  </li>
                ))}
              </ul>
            </Section>
            <Section title="Otomatik tarama">
              {watch.known && !watch.monitor && (
                <p className="mb-3 text-text-secondary">Bu kaynak izlenmiyor: taramalar gözlem toplar ama Gelen Kutusu&apos;na bildirim düşmez.</p>
              )}
              <ScanScheduleList sourceId={sourceId} emptyText="Toplayıcılar sayfasından bu kaynak için bir tarama kurabilirsin." />
            </Section>
          </>
        }
        side={
          <>
            <Section title="Künye">
              <FactList
                items={[
                  { label: "Tür", value: source.source_type },
                  {
                    label: "Adres",
                    value: source.url ? (
                      <a href={source.url} target="_blank" rel="noreferrer noopener" className="link break-all" title={source.url}>
                        {hostOf(source.url)}
                      </a>
                    ) : (
                      "–"
                    ),
                  },
                  { label: "Güvenilirlik", value: `${fmtScore(source.reliability)}, iddiaya en çok ${fmtScore(source.reliability * 0.4)} verir` },
                  { label: "Eklenme", value: fmtDate(source.created_at) },
                ]}
              />
            </Section>
            <Lineage source={source} state={lineage} />
          </>
        }
      />
    </Page>
  );
}

type LineageState = ReturnType<typeof useApi<{ ancestors: LineageNode[]; descendants: LineageNode[]; independent_root_id: string }>>;

/** Köken zinciri: en üstte haberin asıl kaynağı, altta bu kaynaktan aktaranlar. */
function Lineage({ source, state }: { source: Source; state: LineageState }) {
  const toast = useToast();
  const { data, error, reload } = state;
  const up = [...(data?.ancestors ?? [])].reverse();
  const down = data?.descendants ?? [];
  const direct = (data?.ancestors ?? []).filter((a) => a.depth === 1);
  return (
    <Section title="Köken" id="koken" aside={<LineageDialog source={source} linked={direct.map((a) => a.id)} onChanged={reload} />}>
      {error && <ErrorState error={error} onRetry={reload} />}
      {data && (
        <ol className="relative ml-1 border-l border-line-strong">
          {up.map((n) => (
            <ChainNode key={n.id} note={n.id === data.independent_root_id ? "asıl kaynak" : `${fmtInt(n.depth)} adım yukarıda`}>
              <Link href={`/sources/${n.id}`} className="link">
                {n.name}
              </Link>
              {n.depth === 1 && (
                <ConfirmButton
                  size="xs"
                  variant="ghost"
                  confirmLabel="İki kaynak yeniden bağımsız sayılacak."
                  confirmAction="Köken bağını kaldır"
                  aria-label={`${n.name} ile köken bağını kaldır`}
                  onConfirm={async () => {
                    await api.sources.unlinkDerivedFrom(source.id, n.id);
                    toast("Köken bağı kaldırıldı.", "success");
                    reload();
                  }}
                >
                  Kaldır
                </ConfirmButton>
              )}
            </ChainNode>
          ))}
          <ChainNode self note={up.length ? "bu kaynak" : "bu kaynak, bilinen üst kaynağı yok"}>
            <span className="font-medium">{source.name}</span>
          </ChainNode>
          {down.map((n) => (
            <ChainNode key={n.id} note={n.depth === 1 ? "buradan aktarıyor" : `${fmtInt(n.depth)} adım aşağıda`}>
              <Link href={`/sources/${n.id}`} className="link">
                {n.name}
              </Link>
            </ChainNode>
          ))}
        </ol>
      )}
      {data && up.length + down.length > 0 && (
        <p className="mt-4 text-[0.8125rem] leading-relaxed text-text-tertiary">Bu zincirdeki kaynaklar tek tanık sayılır; birbirini doğrulamaz.</p>
      )}
    </Section>
  );
}

function ChainNode({ children, note, self = false }: { children: React.ReactNode; note: string; self?: boolean }) {
  return (
    <li className="relative py-2 pl-5">
      <span aria-hidden className={`absolute top-3.5 -left-[5px] size-[9px] border border-line-strong ${self ? "bg-foreground" : "bg-background"}`} />
      <span className="flex flex-wrap items-center justify-between gap-2">{children}</span>
      <span className="block text-[0.8125rem] text-text-tertiary">{note}</span>
    </li>
  );
}
